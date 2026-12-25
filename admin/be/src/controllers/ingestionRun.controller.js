import ingestionRunService from '~/services/ingestionRun.service.js';

class IngestionRunController {
  async list(req, res) {
    const { data, meta } = await ingestionRunService.list(req.query);
    return res.success(data, 'OK', meta);
  }
}

export default new IngestionRunController();
