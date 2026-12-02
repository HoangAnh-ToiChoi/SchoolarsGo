import authService from '~/services/auth.service.js';
import authCookieController from '~/controllers/authCookie.controller.js';

class AuthController {
  async register(req, res) {
    const result = await authService.register(req.body.email, req.body.password, req.body.full_name, req.get('user-agent'));
    authCookieController.set(res, result);
    return res.success({ user: result.user }, 'Đăng ký thành công');
  }

  async login(req, res) {
    const result = await authService.login(req.body.email, req.body.password, req.get('user-agent'));
    authCookieController.set(res, result);
    return res.success({ user: result.user }, 'Đăng nhập thành công');
  }

  async me(req, res) {
    return res.success(await authService.getMe(req.user.id));
  }

  async account(req, res) {
    return res.success(await authService.getAccount(req.user.id));
  }

  async sessions(req, res) {
    return res.success(await authService.listSessions(req.user.id, req.user.sid));
  }

  async endSession(req, res) {
    await authService.endSession(req.user.id, req.params.id);
    return res.success(null, 'Đã đăng xuất thiết bị');
  }

  async changePassword(req, res) {
    await authService.changePassword(req.user.id, req.user.sid, req.body.current_password, req.body.new_password);
    return res.success(null, 'Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.');
  }

  async logout(req, res) {
    await authService.logout(req.cookies?.refreshToken);
    authCookieController.clear(res);
    return res.success(null, 'Đăng xuất thành công');
  }

  async refresh(req, res) {
    const result = await authService.refresh(req.cookies?.refreshToken);
    authCookieController.set(res, result);
    return res.success({ user: result.user }, 'Phiên đăng nhập đã được làm mới');
  }

  async forgotPassword(req, res) {
    await authService.forgotPassword(req.body.email);
    return res.success(null, 'Nếu email tồn tại, bạn sẽ nhận được link đặt lại mật khẩu trong vài phút.');
  }

  async resetPassword(req, res) {
    await authService.resetPassword(req.body.token, req.body.password);
    authCookieController.clear(res);
    return res.success(null, 'Mật khẩu đã được đặt lại thành công. Vui lòng đăng nhập lại.');
  }
}

export default new AuthController();