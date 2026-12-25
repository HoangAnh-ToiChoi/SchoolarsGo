import sessionAdminService from '~/services/sessionAdmin.service.js';
import { toActor } from '~/utils/auditActor.js';

class SessionAdminController {
  async list(req, res) {
    const { data, meta } = await sessionAdminService.list(req.query, req.user.sid);
    return res.success(data, 'OK', meta);
  }

  async revoke(req, res) {
    await sessionAdminService.revoke(req.params.id, req.user.sid, toActor(req));
    return res.success(null, 'Đã đăng xuất phiên');
  }
}

export default new SessionAdminController();
