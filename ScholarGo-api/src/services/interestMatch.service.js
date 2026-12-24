import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { FOR_YOU_WINDOW_DAYS } from '~/constants/forYou.js';
import {
  INTEREST_CONCURRENCY, INTEREST_MAX_USERS, INTEREST_MIN_POINTS, INTEREST_MIN_SCORE, INTEREST_WEEKLY_LIMIT,
} from '~/constants/interestMatch.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { NOTIFICATION_CHANNEL, NOTIFICATION_KIND } from '~/constants/notificationPreference.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { chunk } from '~/utils/chunk.js';
import { addDays, vnToday, vnWeekStart } from '~/utils/deadline.js';
import alertMatchModel from '~/models/alertMatch.model.js';
import forYouModel from '~/models/forYou.model.js';
import profileMatchModel from '~/models/profileMatch.model.js';
import forYouService from '~/services/forYou.service.js';
import forYouScoreService from '~/services/forYouScore.service.js';
import notificationPreferenceService from '~/services/notificationPreference.service.js';

/**
 * Bộ so khớp mức 3 "Có thể bạn quan tâm" (kiểu YouTube): chấm học bổng mới bằng chính bộ điểm của trang
 * "Dành cho bạn" (hành vi 30 ngày, phai theo thời gian, "Không quan tâm" là điểm âm). Chống đoán bừa:
 * đủ dữ liệu (INTEREST_MIN_POINTS), điểm cao (INTEREST_MIN_SCORE), ít mỗi tuần (INTEREST_WEEKLY_LIMIT).
 * Chỉ trả ứng viên, notificationPipeline.service gộp và ghi.
 */
class InterestMatchService {
  /** Ứng viên mức 3. userId: chỉ xét người đó (mô phỏng). */
  async collect(scholarships, now = new Date(), { userId = null } = {}) {
    if (scholarships.length === 0) return [];

    const userIds = await this.#findUsers(userId, now);
    if (userIds.length === 0) return [];

    const context = await this.#loadContext(scholarships, now);
    if (context.candidates.length === 0) return [];

    const rows = [];
    // await trong vòng lặp có chủ ý: mỗi người đọc DB vài truy vấn, giới hạn số người chấm cùng lúc
    for (const group of chunk(userIds, INTEREST_CONCURRENCY)) {
      const results = await Promise.all(group.map(id => this.#matchUser(id, context, now)));
      rows.push(...results.flat());
    }
    return rows;
  }

  // Người có hành vi gần đây (mới nhất trước), không tắt kênh này
  async #findUsers(userId, now) {
    const today = vnToday(now);
    const sinceDay = addDays(today, 1 - FOR_YOU_WINDOW_DAYS);
    const active = userId ? [userId] : await forYouModel.findRecentlyActiveUserIds(sinceDay, `${sinceDay}T00:00:00+07:00`);
    const unique = [...new Set(active)];

    const channels = await notificationPreferenceService.channelsFor(unique);
    const enabled = unique.filter(id => channels.get(id)[NOTIFICATION_KIND.INTEREST] !== NOTIFICATION_CHANNEL.OFF);
    return enabled.slice(0, INTEREST_MAX_USERS);
  }

  async #loadContext(scholarships, now) {
    const ids = scholarships.map(scholarship => scholarship.id);
    const idParts = chunk(ids, ALERT_ID_CHUNK);
    const [candidateParts, pairParts, used] = await Promise.all([
      Promise.all(idParts.map(part => forYouModel.findCandidatesByIds(part))),
      Promise.all(idParts.map(part => alertMatchModel.findNotifiedPairs(part))),
      profileMatchModel.findUsedSince(vnWeekStart(now), MATCH_LEVEL.INTEREST),
    ]);

    const notified = new Set(pairParts.flat().map(row => `${row.user_id}:${row.scholarship_id}`));
    return { candidates: candidateParts.flat(), notified, usedByUser: this.#countByUser(used) };
  }

  async #matchUser(userId, context, now) {
    const remaining = INTEREST_WEEKLY_LIMIT - (context.usedByUser.get(userId) ?? 0);
    if (remaining <= 0) return [];

    const userContext = await forYouService.buildUserContext(userId, now);
    if (userContext.interests.totalPoints < INTEREST_MIN_POINTS) return [];

    const fresh = context.candidates.filter(scholarship => !context.notified.has(`${userId}:${scholarship.id}`));
    const eligible = forYouService.eligibleCandidates(userContext, fresh);
    const scored = eligible.map(scholarship => ({ id: scholarship.id, ...forYouScoreService.score(userContext, scholarship) }));
    const passed = scored.filter(item => item.score >= INTEREST_MIN_SCORE).sort((left, right) => right.score - left.score);

    return passed.slice(0, remaining).map(item => this.#toRow(userId, item));
  }

  #toRow(userId, { id, score, reason }) {
    return {
      user_id: userId,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: id,
      milestone: 0,
      match_level: MATCH_LEVEL.INTEREST,
      match_score: Number(score.toFixed(4)),
      match_reasons: reason ? [reason] : [],
    };
  }

  #countByUser(rows) {
    const counts = new Map();
    for (const { user_id: userId } of rows) counts.set(userId, (counts.get(userId) ?? 0) + 1);
    return counts;
  }
}

export default new InterestMatchService();
