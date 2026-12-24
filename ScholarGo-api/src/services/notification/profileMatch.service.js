import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { OVERALL } from '~/constants/eligibility.js';
import {
  MATCH_LEVEL, PROFILE_MATCH_CONCURRENCY, PROFILE_MATCH_MAX_PROFILES, PROFILE_MATCH_THRESHOLD, PROFILE_MATCH_WEEKLY_LIMIT,
} from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { chunk } from '~/utils/chunk.js';
import { vnToday } from '~/utils/deadline.js';
import { toRankItem, toRankProfile } from '~/utils/recommend/rankPayload.js';
import matchModel from '~/models/notification/match.model.js';
import eligibilityService from '~/services/eligibility/eligibility.service.js';
import preferenceService from '~/services/notification/preference.service.js';
import rankClient from '~/services/recommend/rankClient.js';

/**
 * Mức 2, hợp hồ sơ: học bổng phải qua hai cửa.
 *   Cửa 1 (luật cứng, eligibility.service): chắc chắn trượt một điều kiện là loại; thiếu thông tin thì đi tiếp.
 *   Cửa 2 (AI): chấm điểm phần còn lại, lấy từ PROFILE_MATCH_THRESHOLD, điểm cao trước, tối đa 5 mỗi tuần.
 * Chỉ xét người đã bật "hợp hồ sơ" VÀ đồng ý cho AI đọc hồ sơ. Chỉ tìm, không ghi thông báo.
 */
class ProfileMatchService {
  /**
   * notified: Set "người:học bổng" đã báo. usedByUser: Map người → số thông báo mức 2 đã nhận tuần này.
   * Trả { rows, aiFailed }: AI lỗi giữa chừng thì dừng, giữ các dòng đã chấm xong.
   */
  async find(scholarships, now, { notified, usedByUser, userId = null }) {
    if (!rankClient.isEnabled()) return { rows: [], aiFailed: false };

    const [profiles, candidates] = await Promise.all([this.#findProfiles(userId), this.#findCandidates(scholarships)]);
    const context = { candidates, notified, usedByUser, today: vnToday(now) };
    const rows = [];
    const checkedUserIds = [];
    let aiFailed = false;

    // await trong vòng lặp có chủ ý: mỗi lần chỉ PROFILE_MATCH_CONCURRENCY hồ sơ gọi AI
    for (const group of chunk(profiles, PROFILE_MATCH_CONCURRENCY)) {
      const results = await Promise.all(group.map(profile => this.#matchProfile(profile, context)));
      const checked = results.filter(result => result !== null);
      group.forEach((profile, index) => { if (results[index] !== null) checkedUserIds.push(profile.user_id); });
      rows.push(...checked.flat());
      aiFailed = checked.length < results.length;
      if (aiFailed) break;
    }

    await this.#touchMatched(checkedUserIds, now);
    return { rows, aiFailed };
  }

  // Lâu chưa xét đứng trước (xoay vòng), để lượt nào cũng tới người khác khi số hồ sơ vượt giới hạn
  async #findProfiles(userId) {
    const enabled = await preferenceService.findProfileMatchUserIds();
    const userIds = userId ? enabled.filter(id => id === userId) : enabled;
    const parts = chunk(userIds, ALERT_ID_CHUNK);
    const profiles = (await Promise.all(parts.map(part => matchModel.findConsentedProfiles(part)))).flat();

    profiles.sort((left, right) => String(left.last_matched_at ?? '').localeCompare(String(right.last_matched_at ?? '')));
    return profiles.slice(0, PROFILE_MATCH_MAX_PROFILES);
  }

  // Học bổng kèm sẵn phần gửi AI: dựng một lần, dùng cho mọi hồ sơ
  async #findCandidates(scholarships) {
    const parts = chunk(scholarships.map(scholarship => scholarship.id), ALERT_ID_CHUNK);
    const found = (await Promise.all(parts.map(part => matchModel.findScholarships(part)))).flat();
    return found.map(scholarship => ({ scholarship, item: toRankItem(scholarship, { withRequirements: true }) }));
  }

  // Trả các dòng thông báo của một hồ sơ, null khi AI lỗi
  async #matchProfile(profile, { candidates, notified, usedByUser, today }) {
    const { user_id: userId } = profile;
    const remaining = PROFILE_MATCH_WEEKLY_LIMIT - (usedByUser.get(userId) ?? 0);
    if (remaining <= 0) return [];

    const fresh = candidates.filter(({ scholarship }) => !notified.has(`${userId}:${scholarship.id}`));
    const eligible = fresh.filter(({ scholarship }) => this.#canApply(profile, scholarship, today));
    if (eligible.length === 0) return [];

    const items = eligible.map(({ item }) => item);
    const response = await rankClient.rank(toRankProfile(profile), items, { limit: remaining, explain: true });
    if (!response) return null;

    const passed = response.results.filter(result => result.score >= PROFILE_MATCH_THRESHOLD);
    return passed.map(result => this.#toRow(userId, result));
  }

  #canApply(profile, scholarship, today) {
    const { overall } = eligibilityService.evaluate(profile, scholarship, today);
    return overall !== OVERALL.INELIGIBLE;
  }

  // Hồ sơ gặp lỗi AI không ghi mốc: lượt sau vẫn đứng đầu hàng
  async #touchMatched(userIds, now) {
    const parts = chunk(userIds, ALERT_ID_CHUNK);
    await Promise.all(parts.map(part => matchModel.touchMatched(part, now.toISOString())));
  }

  #toRow(userId, { id, score, reasons = [] }) {
    return {
      user_id: userId,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: id,
      milestone: 0,
      match_level: MATCH_LEVEL.PROFILE,
      match_reasons: reasons.map(reason => reason.text),
      match_score: score,
    };
  }
}

export default new ProfileMatchService();
