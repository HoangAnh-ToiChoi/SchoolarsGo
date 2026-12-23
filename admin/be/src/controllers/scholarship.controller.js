import scholarshipService from '~/services/scholarship.service.js';
import { toActor } from '~/utils/auditActor.js';

class ScholarshipController {
  async list(req, res) {
    const { data, meta } = await scholarshipService.list(req.query);
    return res.success(data, 'OK', meta);
  }

  async getById(req, res) {
    return res.success(await scholarshipService.getById(req.params.id));
  }

  async create(req, res) {
    const scholarship = await scholarshipService.create(req.body, toActor(req));
    return res.created(scholarship, 'Đã thêm học bổng');
  }

  async update(req, res) {
    const scholarship = await scholarshipService.update(req.params.id, req.body, toActor(req));
    return res.success(scholarship, 'Đã cập nhật học bổng');
  }

  async setFeatured(req, res) {
    const scholarship = await scholarshipService.setFeatured(req.params.id, req.body.isFeatured, toActor(req));
    return res.success(scholarship, 'Đã cập nhật nổi bật');
  }

  async remove(req, res) {
    await scholarshipService.remove(req.params.id, toActor(req));
    return res.success(null, 'Đã xóa học bổng');
  }
}

export default new ScholarshipController();
