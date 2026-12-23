import { AppError, alert as alertErrors } from '~/constants/errors.js';
import { ALERT_MAX_PER_USER } from '~/constants/alert.js';
import alertModel from '~/models/alert.model.js';
import { alertFilterKey } from '~/utils/alertFilter.js';

class AlertService {
  async getAll(userId) {
    return alertModel.findAllByUser(userId);
  }

  async create(userId, filters) {
    const existing = await alertModel.findAllByUser(userId);

    this.#guardNotFollowed(existing, filters);
    if (existing.length >= ALERT_MAX_PER_USER) throw new AppError(alertErrors.LIMIT_REACHED);

    const created = await alertModel.create(userId, filters);
    if (!created) await this.#throwRejected(userId);

    return created;
  }

  // DB từ chối vì request khác chen giữa lúc kiểm tra và lúc ghi: đọc lại để báo đúng lý do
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
