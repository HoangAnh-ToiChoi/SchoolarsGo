import { AppError, session as sessionErrors } from '~/constants/errors.js';
import sessionModel from '~/models/session.model.js';
import { toPageMeta } from '~/utils/pagination.js';

// Trang Phiên đăng nhập: xem và đăng xuất từ xa phiên của mọi người
class SessionAdminService {
  async list(filters, currentSessionId) {
    const { rows, total } = await sessionModel.findActivePage(filters);
    const data = rows.map(row => ({ ...row, is_current: row.id === currentSessionId }));
    return { data, meta: toPageMeta(filters, total) };
  }

  async revoke(id, currentSessionId, actor) {
    if (id === currentSessionId) throw new AppError(sessionErrors.CURRENT_SESSION);

    const revoked = await sessionModel.revokeByAdmin(id, actor);
    if (!revoked) throw new AppError(sessionErrors.NOT_FOUND);
  }
}

export default new SessionAdminService();
