import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { alertFilterKey, isFilterError } from '~/utils/alert/alertFilter.js';
import { chunk } from '~/utils/chunk.js';
import { parseUtc } from '~/utils/deadline.js';
import alertModel from '~/models/alert/alert.model.js';
import matchModel from '~/models/notification/match.model.js';

/**
 * Mức 1, khớp bộ lọc theo dõi: học bổng phải khớp MỌI tiêu chí của bộ lọc (cùng luật với trang chủ, scholarshipFilter.js).
 * Chỉ tìm, không ghi DB: newScholarship.service lọc trùng, cắt trần rồi mới ghi.
 */
class FilterMatchService {
  /**
   * Trả dòng thông báo cho từng cặp người + học bổng khớp, giữ thứ tự của `scholarships`.
   * userId + simulate (mô phỏng): chỉ xét một người và coi học bổng đang mở là "vừa thêm".
   */
  async find(scholarships, { userId = null, simulate = false } = {}) {
    const alerts = await alertModel.findEnabled(userId);
    const matchedByFilter = await this.#matchFilters(alerts, scholarships);

    // Người có nhiều bộ lọc cùng khớp một học bổng chỉ nhận một thông báo, ghi theo bộ lọc tạo trước
    const rows = new Map();
    for (const scholarship of scholarships) {
      for (const alert of alerts) {
        const key = `${alert.user_id}:${scholarship.id}`;
        const matched = matchedByFilter.get(alertFilterKey(alert.filters))?.has(scholarship.id);
        if (!matched || rows.has(key)) continue;
        if (simulate || this.#addedAfterEnabled(scholarship, alert)) rows.set(key, this.#toRow(alert, scholarship.id));
      }
    }
    return [...rows.values()];
  }

  // Map bộ lọc → Set id học bổng khớp. Nhiều người theo dõi cùng một bộ lọc thì chỉ hỏi DB một lần
  async #matchFilters(alerts, scholarships) {
    const filtersByKey = new Map(alerts.map(alert => [alertFilterKey(alert.filters), alert.filters]));
    const idParts = chunk(scholarships.map(scholarship => scholarship.id), ALERT_ID_CHUNK);
    const matched = new Map();

    // Lần lượt từng bộ lọc để không dồn hàng trăm request vào Supabase cùng lúc
    for (const [key, filters] of filtersByKey) {
      try {
        const ids = await this.#matchWithRetry(filters, idParts);
        matched.set(key, new Set(ids));
      } catch (err) {
        // Lỗi tạm thời (mạng, DB): dừng cả lượt, học bổng chưa đánh dấu nên lượt sau xét lại đủ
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
    const parts = await Promise.all(idParts.map(part => matchModel.findMatchingIds(filters, part)));
    return parts.flat();
  }

  // Bật theo dõi rồi mới thêm học bổng thì mới là "học bổng mới" với người đó
  #addedAfterEnabled(scholarship, alert) {
    return parseUtc(scholarship.created_at) >= parseUtc(alert.enabled_at);
  }

  #toRow(alert, scholarshipId) {
    return {
      user_id: alert.user_id,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: scholarshipId,
      milestone: 0,
      match_level: MATCH_LEVEL.FILTER,
      alert_id: alert.id,
      alert_filters: alert.filters,
    };
  }
}

export default new FilterMatchService();
