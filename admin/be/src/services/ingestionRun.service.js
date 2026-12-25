import ingestionRunModel from '~/models/ingestionRun.model.js';
import { toPageMeta } from '~/utils/pagination.js';

// Chỉ xem: việc kéo học bổng chạy ở ScholarGo-api/
class IngestionRunService {
  async list(filters) {
    const { rows, total } = await ingestionRunModel.findPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }
}

export default new IngestionRunService();
