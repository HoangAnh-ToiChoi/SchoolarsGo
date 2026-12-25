import notificationService from '~/services/notification/notification.service.js';
import preferenceService from '~/services/notification/preference.service.js';

class NotificationController {
  async getAll(req, res) {
    const { data, unread } = await notificationService.getAll(req.user.id, { limit: req.query.limit });
    return res.success(data, 'OK', { unread });
  }

  async markRead(req, res) {
    const data = await notificationService.markRead(req.user.id, req.params.id);
    return res.success(data, 'Đã đánh dấu đã đọc.');
  }

  async markAllRead(req, res) {
    const data = await notificationService.markAllRead(req.user.id);
    return res.success(data, 'Đã đánh dấu tất cả đã đọc.');
  }

  async open(req, res) {
    const data = await notificationService.open(req.user.id, req.params.id);
    return res.success(data);
  }

  async dismiss(req, res) {
    const data = await notificationService.dismiss(req.user.id, req.params.id);
    return res.success(data, 'Đã ẩn gợi ý này.');
  }

  async getPreferences(req, res) {
    return res.success(await preferenceService.getForUser(req.user.id));
  }

  async updatePreferences(req, res) {
    const data = await preferenceService.update(req.user.id, req.body);
    return res.success(data, 'Đã lưu cài đặt thông báo.');
  }
}

export default new NotificationController();
