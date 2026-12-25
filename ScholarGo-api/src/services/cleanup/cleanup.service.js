import { MAIL_KEEP_DAYS, NOTIFICATION_KEEP_DAYS, UNVERIFIED_KEEP_DAYS } from '~/constants/cleanup.js';
import { DAY_MS } from '~/constants/time.js';
import cleanupModel from '~/models/cleanup/cleanup.model.js';

/** Dọn dữ liệu cũ. Mỗi hàm trả số dòng đã xóa hoặc đã tắt, chạy lại nhiều lần không sao. */
class CleanupService {
  async removeOldMails(now = new Date()) {
    return cleanupModel.deleteFinishedMails(this.#daysBefore(now, MAIL_KEEP_DAYS));
  }

  async removeOldNotifications(now = new Date()) {
    return cleanupModel.deleteClosedNotifications(this.#daysBefore(now, NOTIFICATION_KEEP_DAYS));
  }

  async disableAbandonedUsers(now = new Date()) {
    return cleanupModel.disableAbandonedUsers(this.#daysBefore(now, UNVERIFIED_KEEP_DAYS));
  }

  #daysBefore(now, days) {
    return new Date(now.getTime() - days * DAY_MS).toISOString();
  }
}

export default new CleanupService();
