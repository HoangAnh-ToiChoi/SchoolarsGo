import applicationModel from '~/models/application.model.js';
import { toPageMeta } from '~/utils/pagination.js';

// Chỉ xem: admin không sửa đơn hộ sinh viên
class ApplicationService {
  async list(filters) {
    const { rows, total } = await applicationModel.findPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }
}

export default new ApplicationService();
