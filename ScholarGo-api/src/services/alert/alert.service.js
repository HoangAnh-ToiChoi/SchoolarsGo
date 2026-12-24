import { AppError, alert as alertErrors } from '~/constants/errors.js';
import { ALERT_LIMIT_OPTIONS, ALERT_MAX_PER_USER } from '~/constants/alert.js';
import alertModel from '~/models/alert/alert.model.js';
import { alertFilterKey } from '~/utils/alert/alertFilter.js';

class AlertService {
  async getAll(userId) {
    return alertModel.findAllByUser(userId);
  }

  /** Giới hạn người dùng tự chọn (1 / 3 / 5); chưa chọn thì mặc định ALERT_MAX_PER_USER. */
  async getLimit(userId) {
    const saved = await alertModel.findLimit(userId);
    return ALERT_LIMIT_OPTIONS.includes(saved) ? saved : ALERT_MAX_PER_USER;
  }

  /**
   * Đủ giới hạn (kể cả theo dõi đang tắt) thì xóa theo dõi cũ nhất để nhường chỗ cho bộ lọc mới.
   * Trả theo dõi vừa tạo kèm `replaced` (các theo dõi đã xóa, rỗng nếu không xóa) để FE báo người dùng.
   */
  async create(userId, filters) {
    const [existing, limit] = await Promise.all([alertModel.findAllByUser(userId), this.getLimit(userId)]);
    this.#guardNotFollowed(existing, filters);

    const replaced = await this.#trimOldest(userId, existing, limit - 1);
    const created = await alertModel.create(userId, filters);
    if (!created) await this.#throwRejected(userId);

    return { ...created, replaced };
  }

  /** Đổi giới hạn; đang theo dõi nhiều hơn thì xóa ngay theo dõi cũ nhất cho vừa. */
  async setLimit(userId, limit) {
    const existing = await alertModel.findAllByUser(userId);

    await alertModel.saveLimit(userId, limit);
    const removed = await this.#trimOldest(userId, existing, limit);

    return { limit, removed };
  }

  // findAllByUser xếp cũ trước: giữ lại `keep` theo dõi mới nhất, xóa phần còn lại trong một câu
  async #trimOldest(userId, existing, keep) {
    const extra = existing.slice(0, Math.max(existing.length - keep, 0));
    if (extra.length === 0) return [];

    await alertModel.deleteManyByUser(extra.map(alert => alert.id), userId);
    return extra.map(alert => ({ id: alert.id, filters: alert.filters }));
  }

  // DB từ chối vì request khác chen giữa lúc kiểm tra và lúc ghi (trigger migration 017 vẫn chặn quá 5): đọc lại để báo đúng lý do
  async #throwRejected(userId) {
    const existing = await alertModel.findAllByUser(userId);
    const isFull = existing.length >= ALERT_MAX_PER_USER;
    throw new AppError(isFull ? alertErrors.LIMIT_REACHED : alertErrors.ALREADY_EXISTS);
  }

  #guardNotFollowed(existing, filters) {
    const key = alertFilterKey(filters);
    const followed = existing.some(alert => alertFilterKey(alert.filters) === key);
    if (followed) throw new AppError(alertErrors.ALREADY_EXISTS);
  }

  async setEnabled(userId, id, enabled) {
    const current = await alertModel.findByIdAndUser(id, userId);
    if (!current) throw new AppError(alertErrors.NOT_FOUND);
    if (current.enabled === enabled) return current;

    const changes = this.#enabledChanges(enabled);
    const updated = await alertModel.update(id, userId, changes);
    if (!updated) throw new AppError(alertErrors.NOT_FOUND);

    return updated;
  }

  // Bật lại thì dời mốc: học bổng thêm trong lúc tắt không báo bù
  #enabledChanges(enabled) {
    if (!enabled) return { enabled };
    const now = new Date();
    return { enabled, enabled_at: now.toISOString() };
  }

  async remove(userId, id) {
    const deleted = await alertModel.deleteByIdAndUser(id, userId);
    if (deleted === 0) throw new AppError(alertErrors.NOT_FOUND);
  }
}

export default new AlertService();
