import { ALERT_ID_CHUNK, ALERT_INSERT_CHUNK } from '~/constants/alert.js';
import { OVERALL } from '~/constants/eligibility.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import {
  MATCH_LEVEL, PROFILE_MATCH_THRESHOLD, PROFILE_MATCH_WEEKLY_LIMIT, PROFILE_MATCH_MAX_PROFILES, PROFILE_MATCH_CONCURRENCY,
} from '~/constants/profileMatch.js';
import { vnToday, vnWeekStart } from '~/utils/deadline.js';
import { toRankItem, toRankProfile } from '~/utils/rankPayload.js';
import alertMatchModel from '~/models/alertMatch.model.js';
import notificationModel from '~/models/notification.model.js';
import profileMatchModel from '~/models/profileMatch.model.js';
import eligibilityService from '~/services/eligibility.service.js';
import rankClient from '~/services/rankClient.js';

/**
 * Thông báo mức 2 (B10): học bổng mới đủ điều kiện và AI chấm hợp hồ sơ thì ghi `new_match` kèm lý do.
 * Chỉ cho người tự bật `profiles.match_alerts`. Chạy trong lượt so khớp của alertMatch.service, SAU mức 1:
 * cặp người + học bổng đã báo ở mức 1 thì không báo lại. AI tắt / lỗi thì bỏ qua mức 2, không làm hỏng lượt.
 */
class ProfileMatchService {
  /** Trả số thông báo mức 2 đã ghi. */
  async notify(scholarshipIds, now = new Date()) {
    if (!rankClient.isEnabled() || scholarshipIds.length === 0) return 0;

    const context = await this.#loadContext(scholarshipIds, now);
    if (context.profiles.length === 0 || context.scholarships.length === 0) return 0;

    const { rows, checkedUserIds } = await this.#matchProfiles(context, vnToday(now));
    const parts = this.#chunk(rows, ALERT_INSERT_CHUNK);
    await Promise.all(parts.map(part => notificationModel.insertIgnoreDuplicates(part)));
    await this.#touchMatched(checkedUserIds, now);

    return rows.length;
  }

  async #loadContext(scholarshipIds, now) {
    const idParts = this.#chunk(scholarshipIds, ALERT_ID_CHUNK);
    const [profiles, used, scholarshipParts, pairParts] = await Promise.all([
      profileMatchModel.findOptedInProfiles(PROFILE_MATCH_MAX_PROFILES),
      profileMatchModel.findUsedSince(vnWeekStart(now)),
      Promise.all(idParts.map(part => profileMatchModel.findScholarships(part))),
      Promise.all(idParts.map(part => alertMatchModel.findNotifiedPairs(part))),
    ]);

    const scholarships = scholarshipParts.flat();
    const items = new Map(scholarships.map(scholarship => [scholarship.id, toRankItem(scholarship, { withRequirements: true })]));
    const notified = new Set(pairParts.flat().map(row => `${row.user_id}:${row.scholarship_id}`));

    return { profiles, scholarships, items, notified, usedByUser: this.#countByUser(used) };
  }

  // Gọi AI theo từng nhóm nhỏ hồ sơ (await trong vòng lặp có chủ ý: giới hạn số request AI cùng lúc, không phải truy vấn DB).
  // AI lỗi giữa chừng thì dừng, giữ các dòng đã chấm xong
  async #matchProfiles(context, today) {
    const rows = [];
    const checkedUserIds = [];
    for (const group of this.#chunk(context.profiles, PROFILE_MATCH_CONCURRENCY)) {
      const results = await Promise.all(group.map(profile => this.#matchProfile(profile, context, today)));
      group.forEach((profile, index) => { if (results[index] !== null) checkedUserIds.push(profile.user_id); });
      rows.push(...results.filter(Boolean).flat());
      if (results.includes(null)) break;
    }

    return { rows, checkedUserIds };
  }

  // Hồ sơ AI lỗi giữa chừng không ghi mốc: lượt sau vẫn đứng đầu hàng chờ
  async #touchMatched(userIds, now) {
    const parts = this.#chunk(userIds, ALERT_ID_CHUNK);
    await Promise.all(parts.map(part => profileMatchModel.touchMatched(part, now.toISOString())));
  }

  // Một hồ sơ: bỏ học bổng không đủ điều kiện hoặc đã báo, AI chấm phần còn lại. Trả null khi AI lỗi
  async #matchProfile(profile, context, today) {
    const remaining = PROFILE_MATCH_WEEKLY_LIMIT - (context.usedByUser.get(profile.user_id) ?? 0);
    if (remaining <= 0) return [];

    const candidates = context.scholarships.filter(scholarship => this.#isCandidate(profile, scholarship, context, today));
    if (candidates.length === 0) return [];

    const items = candidates.map(scholarship => context.items.get(scholarship.id));
    const response = await rankClient.rank(toRankProfile(profile), items, { limit: remaining, explain: true });
    if (!response) return null;

    const passed = response.results.filter(result => result.score >= PROFILE_MATCH_THRESHOLD);
    return passed.slice(0, remaining).map(result => this.#toRow(profile.user_id, result));
  }

  #isCandidate(profile, scholarship, context, today) {
    if (context.notified.has(`${profile.user_id}:${scholarship.id}`)) return false;

    const { overall } = eligibilityService.evaluate(profile, scholarship, today);
    return overall !== OVERALL.INELIGIBLE;
  }

  #toRow(userId, result) {
    const reasons = (result.reasons ?? []).map(reason => reason.text);

    return {
      user_id: userId,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: result.id,
      milestone: 0,
      match_level: MATCH_LEVEL.PROFILE,
      match_reasons: reasons,
      match_score: result.score,
    };
  }

  #countByUser(rows) {
    const counts = new Map();
    for (const { user_id: userId } of rows) counts.set(userId, (counts.get(userId) ?? 0) + 1);

    return counts;
  }

  #chunk(items, size) {
    const parts = [];
    for (let start = 0; start < items.length; start += size) {
      parts.push(items.slice(start, start + size));
    }

    return parts;
  }
}

export default new ProfileMatchService();
