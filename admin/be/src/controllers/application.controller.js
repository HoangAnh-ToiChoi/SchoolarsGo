import applicationService from '~/services/application.service.js';

class ApplicationController {
  async list(req, res) {
    const { data, meta } = await applicationService.list(req.query);
    return res.success(data, 'OK', meta);
  }
}

export default new ApplicationController();
