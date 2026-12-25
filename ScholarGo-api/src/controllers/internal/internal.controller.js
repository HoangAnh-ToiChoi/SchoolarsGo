import scholarshipChangesService from '~/services/scholarship/scholarshipChanges.service.js';

class InternalController {
  async scholarshipChanges(req, res) {
    const data = await scholarshipChangesService.listChanges(req.query);
    return res.success(data);
  }
}

export default new InternalController();
