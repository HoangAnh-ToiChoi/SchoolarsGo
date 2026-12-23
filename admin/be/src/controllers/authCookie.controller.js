import { getCookieSameSite } from '~/configs/jwt.config.js';
import { isProduction } from '~/configs/app.config.js';
import { ACCESS_COOKIE, ACCESS_TTL_MS, REFRESH_COOKIE, SESSION_TTL_MS } from '~/constants/auth.js';

const ACCESS_PATH = '/api';
const REFRESH_PATH = '/api/auth';

/** Đặt và xóa cookie đăng nhập (httpOnly: JavaScript của trang không đọc được token). */
class AuthCookieController {
  set(res, { accessToken, refreshToken }) {
    res.cookie(ACCESS_COOKIE, accessToken, this.#options(ACCESS_PATH, ACCESS_TTL_MS));
    res.cookie(REFRESH_COOKIE, refreshToken, this.#options(REFRESH_PATH, SESSION_TTL_MS));
  }

  clear(res) {
    res.clearCookie(ACCESS_COOKIE, this.#options(ACCESS_PATH));
    res.clearCookie(REFRESH_COOKIE, this.#options(REFRESH_PATH));
  }

  #options(path, maxAge) {
    return { httpOnly: true, secure: isProduction(), sameSite: getCookieSameSite(), maxAge, path };
  }
}

export default new AuthCookieController();
