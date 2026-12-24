import authCookieController from '~/controllers/authCookie.controller.js';
import authService from '~/services/auth.service.js';
import googleAuthService from '~/services/googleAuth.service.js';
import { REFRESH_COOKIE } from '~/constants/auth.js';

class AuthController {
  async login(req, res) {
    const { email, password } = req.body;
    const result = await authService.login(email, password, req.get('user-agent'));
    authCookieController.set(res, result);
    return res.success({ user: result.user }, 'Đăng nhập thành công');
  }

  async googleLogin(req, res) {
    const result = await googleAuthService.login(req.body.credential, req.get('user-agent'));
    authCookieController.set(res, result);
    return res.success({ user: result.user }, 'Đăng nhập thành công');
  }

  async refresh(req, res) {
    const result = await authService.refresh(req.cookies[REFRESH_COOKIE]);
    authCookieController.set(res, result);
    return res.success({ user: result.user });
  }

  async logout(req, res) {
    await authService.logout(req.cookies[REFRESH_COOKIE]);
    authCookieController.clear(res);
    return res.success(null, 'Đã đăng xuất');
  }

  me(req, res) {
    const { id, email, full_name } = req.user;
    return res.success({ id, email, full_name });
  }
}

export default new AuthController();
