import notificationService from '~/services/notification.service.js';

class NotificationController {
  async list(req, res) {
    const { data, meta } = await notificationService.list(req.query);
    return res.success(data, 'OK', meta);
  }
}

export default new NotificationController();
