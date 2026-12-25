import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { MAIL_KIND } from '~/constants/notificationMail.js';
import { MATCH_LEVEL, NOTIFY_WEEKLY_BUDGET } from '~/constants/notificationMatching.js';
import { NOTIFICATION_INSERT_CHUNK } from '~/constants/notification.js';
import { chunk } from '~/utils/chunk.js';
import { vnWeekStart } from '~/utils/deadline.js';
import matchModel from '~/models/notification/match.model.js';
import notificationModel from '~/models/notification/notification.model.js';
import filterMatchService from '~/services/notification/filterMatch.service.js';
import mailService from '~/services/notification/mail.service.js';
import preferenceService from '~/services/notification/preference.service.js';
import profileMatchService from '~/services/notification/profileMatch.service.js';

// Ghi nhiều dòng một lần thì mọi dòng phải cùng tập cột: cột mức kia không có thì điền null
const OPTIONAL_COLUMNS = Object.freeze({ alert_id: null, alert_filters: null, match_reasons: null, match_score: null });

/**
 * Báo học bổng mới sáng Chủ nhật: mức 1 (khớp bộ lọc) rồi mức 2 (hợp hồ sơ), gộp một mail cho mỗi người.
 */
class NewScholarshipService {
  /** Job Chủ nhật 8:00. Ghi thông báo trước, đánh dấu đã xét sau: sập giữa chừng thì lượt sau xét lại, không báo trùng. */
  async run(now = new Date()) {
    const scholarships = await matchModel.findUnchecked();
    if (scholarships.length === 0) return { checked: 0, filter: 0, profile: 0, mailed: 0, cut: 0, aiFailed: false };

    const result = await this.notify(scholarships, now);
    const parts = chunk(scholarships.map(scholarship => scholarship.id), ALERT_ID_CHUNK);
    await Promise.all(parts.map(part => matchModel.markChecked(part, now.toISOString())));
    return { checked: scholarships.length, ...result };
  }

  /**
   * Tìm người hợp với các học bổng này rồi báo. userId + simulate (mô phỏng): chỉ xét và báo cho một người.
   * Trả số thông báo mỗi mức, số mail, số bị cắt vì hết trần tuần, AI có lỗi không.
   */
  async notify(scholarships, now, { userId = null, simulate = false } = {}) {
    const history = await this.#loadHistory(scholarships, now);

    const matched = await filterMatchService.find(scholarships, { userId, simulate });
    const unseen = matched.filter(row => !history.notified.has(this.#pairKey(row)));
    const filterRows = await preferenceService.dropMuted(unseen);
    // Đã báo ở mức 1 thì mức 2 không báo lại
    for (const row of filterRows) history.notified.add(this.#pairKey(row));
    const { rows: profileRows, aiFailed } = await this.#findProfileRows(scholarships, now, { ...history, userId });

    const candidates = [...filterRows, ...profileRows];
    // Mô phỏng không tính thông báo đã nhận trong tuần, để bấm thử được nhiều lần; mỗi lượt vẫn tối đa bằng trần tuần
    const allowed = this.#capPerWeek(candidates, simulate ? new Map() : history.usedTotal);
    const inserted = await this.#insert(allowed);
    const mailed = await mailService.queue(MAIL_KIND.NEW_MATCH, inserted, now, { isTest: simulate });

    const count = level => inserted.filter(row => row.match_level === level).length;
    const counts = { filter: count(MATCH_LEVEL.FILTER), profile: count(MATCH_LEVEL.PROFILE) };
    return { ...counts, mailed, cut: candidates.length - allowed.length, aiFailed };
  }

  // Đã báo gì rồi: cặp người + học bổng (mọi lúc) và số thông báo mỗi người đã nhận tuần này
  async #loadHistory(scholarships, now) {
    const parts = chunk(scholarships.map(scholarship => scholarship.id), ALERT_ID_CHUNK);
    const [used, ...pairs] = await Promise.all([
      matchModel.findUsedSince(vnWeekStart(now)),
      ...parts.map(part => matchModel.findNotifiedPairs(part)),
    ]);

    return {
      notified: new Set(pairs.flat().map(row => this.#pairKey(row))),
      usedTotal: this.#countByUser(used),
      usedByUser: this.#countByUser(used.filter(row => row.match_level === MATCH_LEVEL.PROFILE)),
    };
  }

  // try/catch có chủ ý: mức 2 lỗi thì chỉ mất mức 2, mức 1 vẫn phải báo
  async #findProfileRows(scholarships, now, options) {
    try {
      return await profileMatchService.find(scholarships, now, options);
    } catch (err) {
      console.warn('[Notification] Bỏ qua mức hợp hồ sơ:', err.message);
      return { rows: [], aiFailed: false };
    }
  }

  // Mức 1 đứng trước mức 2 nên khi hết trần thì mức 2 bị cắt trước
  #capPerWeek(rows, usedTotal) {
    const counts = new Map(usedTotal);
    return rows.filter(({ user_id: userId }) => {
      const count = counts.get(userId) ?? 0;
      if (count >= NOTIFY_WEEKLY_BUDGET) return false;
      counts.set(userId, count + 1);
      return true;
    });
  }

  async #insert(rows) {
    const parts = chunk(rows.map(row => ({ ...OPTIONAL_COLUMNS, ...row })), NOTIFICATION_INSERT_CHUNK);
    return (await Promise.all(parts.map(part => notificationModel.insertIgnoreDuplicates(part)))).flat();
  }

  #pairKey({ user_id: userId, scholarship_id: scholarshipId }) {
    return `${userId}:${scholarshipId}`;
  }

  #countByUser(rows) {
    const counts = new Map();
    for (const { user_id: userId } of rows) counts.set(userId, (counts.get(userId) ?? 0) + 1);
    return counts;
  }
}

export default new NewScholarshipService();
