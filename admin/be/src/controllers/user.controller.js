import userService from '~/services/user.service.js';
import { toActor } from '~/utils/auditActor.js';

class UserController {
  async list(req, res) {
    const { data, meta } = await userService.list(req.query);
    return res.success(data, 'OK', meta);
  }

  async changeRole(req, res) {
    const user = await userService.changeRole(req.params.id, req.body.role, toActor(req));
    return res.success(user, 'Đã đổi quyền');
  }

  async changeStatus(req, res) {
    const user = await userService.changeStatus(req.params.id, req.body.isActive, toActor(req));
    return res.success(user, 'Đã đổi trạng thái tài khoản');
  }

  async unlockLogin(req, res) {
    const user = await userService.unlockLogin(req.params.id, toActor(req));
    return res.success(user, 'Đã mở khóa đăng nhập');
  }
}

export default new UserController();
