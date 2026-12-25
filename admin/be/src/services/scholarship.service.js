import { AppError, scholarship as scholarshipErrors } from '~/constants/errors.js';
import { ADMIN_DEGREE_SOURCE } from '~/constants/scholarship.js';
import scholarshipModel from '~/models/scholarship.model.js';
import { toStoredDeadline } from '~/utils/deadline.js';
import { toPageMeta } from '~/utils/pagination.js';
import { toCountryValue, toCoverageValue } from '~/utils/scholarshipVocabulary.js';

class ScholarshipService {
  async list(filters) {
    const { rows, total } = await scholarshipModel.findPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }

  async getById(id) {
    return this.#assertFound(await scholarshipModel.findById(id));
  }

  create(data, actor) {
    const record = this.#toRecord(data);
    return scholarshipModel.create(record, actor);
  }

  async update(id, data, actor) {
    const record = this.#toRecord(data);
    return this.#assertFound(await scholarshipModel.update(id, record, actor));
  }

  async setFeatured(id, isFeatured, actor) {
    return this.#assertFound(await scholarshipModel.setFeatured(id, isFeatured, actor));
  }

  async remove(id, actor) {
    this.#assertFound(await scholarshipModel.hide(id, actor));
  }

  // Form gõ tự do ("UK", "Tuition Only"): quy về giá trị chuẩn để bộ lọc của web sinh viên khớp.
  // Trường không gửi thì không đụng tới
  #toRecord(data) {
    const record = { ...data };
    if (data.country) record.country = toCountryValue(data.country);
    if (data.coverage) record.coverage = toCoverageValue(data.coverage);
    if (data.deadline) record.deadline = toStoredDeadline(data.deadline);
    if (data.degree) record.degree_source = ADMIN_DEGREE_SOURCE;

    return record;
  }

  #assertFound(scholarship) {
    if (!scholarship) throw new AppError(scholarshipErrors.NOT_FOUND);
    return scholarship;
  }
}

export default new ScholarshipService();
