import auditLogModel from '~/models/auditLog.model.js';
import { toPageMeta } from '~/utils/pagination.js';

// Chỉ xem: không có đường nào sửa hay xóa nhật ký
class AuditLogService {
  async list(filters) {
    const { rows, total } = await auditLogModel.findPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }
}

export default new AuditLogService();
