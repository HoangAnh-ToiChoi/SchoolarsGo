import { NOTIFICATION_STATS_DAYS, OUTBOX_STATUSES } from '~/constants/notification.js';
import notificationModel from '~/models/notification.model.js';
import { toPageMeta } from '~/utils/pagination.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Thứ tự dòng trong bảng hiệu quả: nhắc hạn rồi 3 mức "học bổng mới"
const STATS_ROWS = Object.freeze([
  { key: 'deadline', type: 'deadline', level: null },
  { key: 'filter', type: 'new_match', level: 1 },
  { key: 'profile', type: 'new_match', level: 2 },
  { key: 'interest', type: 'new_match', level: 3 },
]);

// Chỉ xem: thông báo do luồng thông báo của ScholarGo-api/ tạo, mail do worker hàng đợi gửi
class NotificationService {
  async list(filters) {
    const { rows, total } = await notificationModel.findPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }

  async listOutbox(filters) {
    const { rows, total } = await notificationModel.findOutboxPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }

  /** Hiệu quả 30 ngày: mỗi loại tạo bao nhiêu, tỉ lệ bấm mở, tỉ lệ "Không quan tâm"; mail theo trạng thái. */
  async getStats(now = new Date()) {
    const since = new Date(now.getTime() - NOTIFICATION_STATS_DAYS * DAY_MS).toISOString();
    const [levels, outbox] = await Promise.all([
      notificationModel.countByLevelSince(since),
      notificationModel.countOutboxSince(since),
    ]);

    return { days: NOTIFICATION_STATS_DAYS, levels: STATS_ROWS.map(row => this.#levelStats(row, levels)), outbox: this.#outboxStats(outbox) };
  }

  #levelStats({ key, type, level }, rows) {
    const found = rows.find(row => row.type === type && (level === null || row.match_level === level));
    const { created = 0, opened = 0, dismissed = 0 } = found ?? {};
    return { key, created, opened, dismissed, openRate: this.#rate(opened, created), dismissRate: this.#rate(dismissed, created) };
  }

  #outboxStats(rows) {
    const byStatus = new Map(rows.map(row => [row.status, row.total]));
    return Object.fromEntries(OUTBOX_STATUSES.map(status => [status, byStatus.get(status) ?? 0]));
  }

  #rate(part, total) {
    return total === 0 ? null : Math.round((part / total) * 100);
  }
}

export default new NotificationService();
