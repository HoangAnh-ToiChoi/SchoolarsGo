import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { OVERALL } from '~/constants/eligibility.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { NOTIFICATION_KIND } from '~/constants/notificationPreference.js';
import {
  MATCH_LEVEL, PROFILE_MATCH_THRESHOLD, PROFILE_MATCH_WEEKLY_LIMIT, PROFILE_MATCH_MAX_PROFILES, PROFILE_MATCH_CONCURRENCY,
} from '~/constants/profileMatch.js';
import { chunk } from '~/utils/chunk.js';
import { vnToday, vnWeekStart } from '~/utils/deadline.js';
import { toRankItem, toRankProfile } from '~/utils/rankPayload.js';
import alertMatchModel from '~/models/alertMatch.model.js';
import profileMatchModel from '~/models/profileMatch.model.js';
import eligibilityService from '~/services/eligibility.service.js';
import notificationPreferenceService from '~/services/notificationPreference.service.js';
import rankClient from '~/services/rankClient.js';

/**
 * Bộ so khớp mức 2 (hợp hồ sơ): bước 1 luật cứng (eligibility) loại học bổng trượt điều kiện, bước 2 AI xếp hạng
 * phần còn lại kèm lý do. Chỉ xét người đã bật kênh "hợp hồ sơ" VÀ đồng ý cho AI đọc hồ sơ. Chỉ trả ứng viên,
 * notificationPipeline.service gộp và ghi. AI tắt thì trả rỗng.
 */
class ProfileMatchService {
  /** Ứng viên mức 2. userId: chỉ xét hồ sơ của người đó (mô phỏng). */
  async collect(scholarshipIds, now = new Date(), { userId = null } = {}) {
    if (!rankClient.isEnabled() || scholarshipIds.length === 0) return [];

    const context = await this.#loadContext(scholarshipIds, now, userId);
    if (context.profiles.length === 0 || context.scholarships.length === 0) return [];

    const { rows, checkedUserIds } = await this.#matchProfiles(context, vnToday(now));
    await this.#touchMatched(checkedUserIds, now);
    return rows;
  }

  // Người đã bật kênh hợp hồ sơ (mặc định tắt nên số này nhỏ); có ai_consent mới được gửi hồ sơ cho AI
  async #findProfiles(userId) {
    const enabled = await notificationPreferenceService.findEnabledUserIds(NOTIFICATION_KIND.PROFILE);
    const userIds = userId ? enabled.filter(id => id === userId) : enabled;
    const parts = chunk(userIds, ALERT_ID_CHUNK);
    const profiles = (await Promise.all(parts.map(part => profileMatchModel.findOptedInProfiles(part)))).flat();

    profiles.sort((left, right) => String(left.last_matched_at ?? '').localeCompare(String(right.last_matched_at ?? '')));
    return profiles.slice(0, PROFILE_MATCH_MAX_PROFILES);
  }

  async #loadContext(scholarshipIds, now, userId) {
    const idParts = chunk(scholarshipIds, ALERT_ID_CHUNK);
    const [profiles, used, scholarshipParts, pairParts] = await Promise.all([
      this.#findProfiles(userId),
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
    for (const group of chunk(context.profiles, PROFILE_MATCH_CONCURRENCY)) {
      const results = await Promise.all(group.map(profile => this.#matchProfile(profile, context, today)));
      group.forEach((profile, index) => { if (results[index] !== null) checkedUserIds.push(profile.user_id); });
      rows.push(...results.filter(Boolean).flat());
      if (results.includes(null)) break;
    }

    return { rows, checkedUserIds };
  }

  // Hồ sơ AI lỗi giữa chừng không ghi mốc: lượt sau vẫn đứng đầu hàng chờ
  async #touchMatched(userIds, now) {
    const parts = chunk(userIds, ALERT_ID_CHUNK);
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
}

export default new ProfileMatchService();
