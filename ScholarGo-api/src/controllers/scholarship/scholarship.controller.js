import { COUNTRIES_CACHE_CONTROL } from '~/constants/scholarship.js';
import scholarshipService from '~/services/scholarship/scholarship.service.js';
import eligibilityService from '~/services/eligibility/eligibility.service.js';
import similarService from '~/services/scholarship/similar.service.js';

class ScholarshipController {
  async getAll(req, res) {
    const { data, meta } = await scholarshipService.getAll(req.query, req.user?.id);
    return res.success(data, 'Scholarships retrieved', meta);
  }

  async getFeatured(req, res) {
    const data = await scholarshipService.getFeatured();
    return res.success(data);
  }

  async getCountries(req, res) {
    const data = await scholarshipService.getCountries();
    res.set('Cache-Control', COUNTRIES_CACHE_CONTROL);
    return res.success(data);
  }

  async getById(req, res) {
    const data = await scholarshipService.getById(req.params.id, req.user?.id);
    return res.success(data);
  }

  async getSimilar(req, res) {
    const { items, source } = await similarService.getSimilar(req.params.id);
    return res.success(items, 'OK', { source });
  }

  async getEligibility(req, res) {
    const data = await eligibilityService.checkScholarship(req.user.id, req.params.id);
    return res.success(data);
  }
}

export default new ScholarshipController();