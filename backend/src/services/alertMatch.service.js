import { ALERT_ID_CHUNK, ALERT_INSERT_CHUNK, ALERT_WEEKLY_LIMIT } from '~/constants/alert.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import alertModel from '~/models/alert.model.js';
import alertMatchModel from '~/models/alertMatch.model.js';
import notificationModel from '~/models/notification.model.js';
import profileMatchService from '~/services/profileMatch.service.js';
import { alertFilterKey, isFilterError } from '~/utils/alertFilter.js';
import { parseUtc, vnWeekStart } from '~/utils/deadline.js';

class AlertMatchService {
  #running = null;

  /** Báo học bổng mới cho người theo dõi. Trong một tiến trình, lần gọi chồng dùng chung lượt đang chạy. */
  async notifyNewScholarships({ now = new Date() } = {}) {
    if (this.#running) return this.#running;

    this.#running = this.#run(now);
    try {
      return await this.#running;
    } finally {
      this.#running = null;
    }
  }

  // Ghi thông báo trước, đánh dấu đã xét sau: sập giữa chừng thì lượt sau xét lại, UNIQUE chặn báo trùng
  async #run(now) {
    const scholarships = await alertMatchModel.findUncheckedByRank();
    if (scholarships.length === 0) return { checked: 0, notified: 0 };

    const rows = await this.#buildNotifications(scholarships, now);
    const parts = this.#chunk(rows, ALERT_INSERT_CHUNK);

    await Promise.all(parts.map(part => notificationModel.insertIgnoreDuplicates(part)));
    const profileMatched = await this.#notifyProfileMatches(scholarships, now);
    await this.#markChecked(scholarships, now);

    return { checked: scholarships.length, notified: rows.length + profileMatched };
  }

  // Mức 2 chạy sau mức 1 (cặp đã báo ở mức 1 không báo lại). try/catch có chủ ý: mức 2 lỗi chỉ bỏ mức 2,
  // mức 1 đã ghi và học bổng vẫn được đánh dấu đã xét
  async #notifyProfileMatches(scholarships, now) {
    const ids = scholarships.map(scholarship => scholarship.id);
    try {
      return await profileMatchService.notify(ids, now);
    } catch (err) {
      console.warn('[Alert] Bỏ qua thông báo mức 2:', err.message);
      return 0;
    }
  }

  async #markChecked(scholarships, now) {
    const ids = scholarships.map(scholarship => scholarship.id);
    const parts = this.#chunk(ids, ALERT_ID_CHUNK);
    const checkedAt = now.toISOString();

    await Promise.all(parts.map(part => alertMatchModel.markChecked(part, checkedAt)));
  }

  async #buildNotifications(scholarships, now) {
    const [alerts, state] = await Promise.all([
      alertModel.findEnabled(),
      this.#loadSentState(scholarships, now),
    ]);
    const matchedByFilter = await this.#matchFilters(alerts, scholarships);

    const rows = [];
    for (const scholarship of scholarships) {
      const matching = alerts.filter(alert => this.#isMatch(alert, scholarship, matchedByFilter));
      const taken = this.#takeRows(matching, scholarship.id, state);
      rows.push(...taken);
    }

    return rows;
  }

  // Nhiều người theo dõi cùng một bộ lọc thì chỉ hỏi DB một lần
  async #matchFilters(alerts, scholarships) {
    const filtersByKey = new Map(alerts.map(alert => [alertFilterKey(alert.filters), alert.filters]));
    const ids = scholarships.map(scholarship => scholarship.id);
    const idParts = this.#chunk(ids, ALERT_ID_CHUNK);
    const matched = new Map();

    // Lần lượt từng bộ lọc để không dồn hàng trăm request vào Supabase cùng lúc
    for (const [key, filters] of filtersByKey) {
      try {
        const ids = await this.#matchWithRetry(filters, idParts);
        matched.set(key, new Set(ids));
      } catch (err) {
        // Lỗi tạm thời (mạng, DB): dừng cả lượt, chưa đánh dấu nên lượt sau làm lại đủ
        if (!isFilterError(err)) throw err;
        // Lỗi do chính bộ lọc: thử mãi vẫn vậy nên bỏ riêng nó, không chặn thông báo của người khác
        console.warn('[Alert] Bỏ qua một bộ lọc lỗi:', err.message);
      }
    }

    return matched;
  }

  // Thử lại một lần: lỗi mạng thoáng qua không phải bỏ cả lượt
  async #matchWithRetry(filters, idParts) {
    try {
      return await this.#matchOnce(filters, idParts);
    } catch (err) {
      if (isFilterError(err)) throw err;
      return this.#matchOnce(filters, idParts);
    }
  }

  async #matchOnce(filters, idParts) {
    const parts = await Promise.all(idParts.map(part => alertMatchModel.findMatchingIds(filters, part)));
    return parts.flat();
  }

  #isMatch(alert, scholarship, matchedByFilter) {
    const key = alertFilterKey(alert.filters);
    const matchedIds = matchedByFilter.get(key);
    const addedAfterEnabled = parseUtc(scholarship.created_at) >= parseUtc(alert.enabled_at);

    return addedAfterEnabled && Boolean(matchedIds?.has(scholarship.id));
  }

  // Hai câu hỏi khác nhau: cặp này từng báo chưa (mọi lúc) và theo dõi này dùng mấy lượt rồi (tuần này)
  async #loadSentState(scholarships, now) {
    const ids = scholarships.map(scholarship => scholarship.id);
    const parts = this.#chunk(ids, ALERT_ID_CHUNK);
    const [used, ...pairParts] = await Promise.all([
      alertMatchModel.findUsedQuotaSince(vnWeekStart(now)),
      ...parts.map(part => alertMatchModel.findNotifiedPairs(part)),
    ]);

    const state = { pairs: new Set(), countByFilter: new Map() };
    for (const row of pairParts.flat()) this.#addPair(state, row);
    for (const row of used) this.#addUsed(state, row);

    return state;
  }

  #addPair(state, { user_id: userId, scholarship_id: scholarshipId }) {
    state.pairs.add(`${userId}:${scholarshipId}`);
  }

  // Đếm theo người + bộ lọc, không theo id: xóa rồi tạo lại cùng bộ lọc không được thêm lượt
  #quotaKey(userId, filters) {
    return `${userId}:${alertFilterKey(filters ?? {})}`;
  }

  #addUsed(state, { user_id: userId, alert_filters: filters }) {
    const key = this.#quotaKey(userId, filters);
    const count = state.countByFilter.get(key) ?? 0;
    state.countByFilter.set(key, count + 1);
  }

  // Mỗi người một thông báo cho mỗi học bổng, tính vào theo dõi tạo sớm nhất còn lượt trong tuần
  #takeRows(alerts, scholarshipId, state) {
    const rows = [];
    for (const alert of alerts) {
      const quotaKey = this.#quotaKey(alert.user_id, alert.filters);
      const used = state.countByFilter.get(quotaKey) ?? 0;
      const alreadySent = state.pairs.has(`${alert.user_id}:${scholarshipId}`);
      if (alreadySent || used >= ALERT_WEEKLY_LIMIT) continue;

      const row = this.#toRow(alert, scholarshipId);
      this.#addPair(state, row);
      this.#addUsed(state, row);
      rows.push(row);
    }

    return rows;
  }

  #toRow(alert, scholarshipId) {
    return {
      user_id: alert.user_id,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: scholarshipId,
      alert_id: alert.id,
      alert_filters: alert.filters,
      milestone: 0,
    };
  }

  #chunk(items, size) {
    const parts = [];
    for (let start = 0; start < items.length; start += size) {
      parts.push(items.slice(start, start + size));
    }

    return parts;
  }
}

export default new AlertMatchService();
