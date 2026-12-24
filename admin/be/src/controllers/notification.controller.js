import notificationService from '~/services/notification.service.js';

class NotificationController {
  async list(req, res) {
    const { data, meta } = await notificationService.list(req.query);
    return res.success(data, 'OK', meta);
  }

  async listOutbox(req, res) {
    const { data, meta } = await notificationService.listOutbox(req.query);
    return res.success(data, 'OK', meta);
  }

  async getStats(req, res) {
    return res.success(await notificationService.getStats());
  }
}

export default new NotificationController();
