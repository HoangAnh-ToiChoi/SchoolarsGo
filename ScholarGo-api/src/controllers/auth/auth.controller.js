import authService from '~/services/auth/auth.service.js';
import authCookieController from '~/controllers/auth/authCookie.controller.js';
import googleAuthService from '~/services/auth/googleAuth.service.js';

class AuthController {
  async register(req, res) {
    await authService.register(req.body.email, req.body.password, req.body.full_name);
    // Cùng một câu cho email mới và email đã có: không lộ email nào đã đăng ký
    return res.success(null, 'Đã gửi email xác minh. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản.');
  }

  async verifyEmail(req, res) {
    await authService.verifyEmail(req.body.token);
    return res.success(null, 'Email đã được xác minh. Bạn có thể đăng nhập.');
  }

  async resendVerification(req, res) {
    await authService.resendVerification(req.body.email);
    return res.success(null, 'Nếu email cần xác minh, bạn sẽ nhận được link mới trong vài phút.');
  }

  async login(req, res) {
    const result = await authService.login(req.body.email, req.body.password, req.get('user-agent'));
    authCookieController.set(res, result);
    return res.success({ user: result.user }, 'Đăng nhập thành công');
  }

  // Đăng nhập bằng Google: token Google đổi lấy phiên riêng của app (cookie như đăng nhập mật khẩu)
  async googleLogin(req, res) {
    const result = await googleAuthService.login(req.body.credential, req.get('user-agent'), req.body.password);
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