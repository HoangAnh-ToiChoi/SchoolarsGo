import { ALERT_ID_CHUNK, ALERT_INSERT_CHUNK, ALERT_WEEKLY_LIMIT } from '~/constants/alert.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import alertModel from '~/models/alert.model.js';
import alertMatchModel from '~/models/alertMatch.model.js';
import notificationModel from '~/models/notification.model.js';
import { alertFilterKey } from '~/utils/alertFilter.js';
import { chunk } from '~/utils/chunk.js';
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
    const parts = chunk(rows, ALERT_INSERT_CHUNK);
    await Promise.all(parts.map(part => notificationModel.insertIgnoreDuplicates(part)));
    await this.#markChecked(scholarships, now);
    return { checked: scholarships.length, notified: rows.length };
  }

  async #markChecked(scholarships, now) {
    const ids = scholarships.map(scholarship => scholarship.id);
    const parts = chunk(ids, ALERT_ID_CHUNK);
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
    const idParts = chunk(ids, ALERT_ID_CHUNK);
    const matched = new Map();
    // Lần lượt từng bộ lọc để không dồn hàng trăm request vào Supabase cùng lúc
    let lastError = null;
    for (const [key, filters] of filtersByKey) {
      try {
        const ids = await this.#matchWithRetry(filters, idParts);
        matched.set(key, new Set(ids));
      } catch (err) {
        // Một bộ lọc hỏng không được chặn thông báo của mọi người
        lastError = err;
        console.warn('[Alert] Bỏ qua một bộ lọc lỗi:', err.message);
      }
    }
    // Bộ lọc nào cũng lỗi là DB hỏng: dừng để không đánh dấu đã xét, lượt sau làm lại
    if (lastError && matched.size === 0) throw lastError;
    return matched;
  }

  // Thử lại một lần: lỗi mạng thoáng qua không làm mất thông báo
  async #matchWithRetry(filters, idParts) {
    try {
      return await this.#matchOnce(filters, idParts);
    } catch {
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
    const parts = chunk(ids, ALERT_ID_CHUNK);
    const [used, ...pairParts] = await Promise.all([
      alertMatchModel.findUsedQuotaSince(vnWeekStart(now)),
      ...parts.map(part => alertMatchModel.findNotifiedPairs(part)),
    ]);
    const state = { pairs: new Set(), countByAlert: new Map() };
    for (const row of pairParts.flat()) this.#addPair(state, row);
    for (const row of used) this.#addUsed(state, row);
    return state;
  }

  #addPair(state, { user_id: userId, scholarship_id: scholarshipId }) {
    state.pairs.add(`${userId}:${scholarshipId}`);
  }

  #addUsed(state, { alert_id: alertId }) {
    const count = state.countByAlert.get(alertId) ?? 0;
    state.countByAlert.set(alertId, count + 1);
  }

  // Mỗi người một thông báo cho mỗi học bổng, tính vào theo dõi tạo sớm nhất còn lượt trong tuần
  #takeRows(alerts, scholarshipId, state) {
    const rows = [];
    for (const alert of alerts) {
      const used = state.countByAlert.get(alert.id) ?? 0;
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
      milestone: 0,
    };
  }
}

export default new AlertMatchService();
