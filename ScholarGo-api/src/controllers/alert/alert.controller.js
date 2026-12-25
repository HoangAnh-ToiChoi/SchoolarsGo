import alertService from '~/services/alert/alert.service.js';

class AlertController {
  async getAll(req, res) {
    const data = await alertService.getAll(req.user.id);
    return res.success(data);
  }

  async create(req, res) {
    const data = await alertService.create(req.user.id, req.body.filters);
    return res.created(data, 'Đã theo dõi bộ lọc này.');
  }

  async setEnabled(req, res) {
    const data = await alertService.setEnabled(req.user.id, req.params.id, req.body.enabled);
    return res.success(data);
  }

  async setLimit(req, res) {
    const data = await alertService.setLimit(req.user.id, req.body.limit);
    return res.success(data, 'Đã đổi số bộ lọc theo dõi tối đa.');
  }

  async remove(req, res) {
    await alertService.remove(req.user.id, req.params.id);
    return res.success(null, 'Đã xóa theo dõi.');
  }
}

export default new AlertController();
