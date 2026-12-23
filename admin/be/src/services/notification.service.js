import notificationModel from '~/models/notification.model.js';
import { toPageMeta } from '~/utils/pagination.js';

// Chỉ xem: thông báo do cron của ScholarGo-api/ gửi
class NotificationService {
  async list(filters) {
    const { rows, total } = await notificationModel.findPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }
}

export default new NotificationService();
