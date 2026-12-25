import sessionService from '~/services/session.service.js';
import requireRole from '~/middlewares/requireRole.js';
import { ACCESS_COOKIE, ADMIN_ROLE } from '~/constants/auth.js';
import { AppError, authorization } from '~/constants/errors.js';

// Chỉ nhận token trong cookie httpOnly, không nhận header Authorization
async function auth(req, res, next) {
  const token = req.cookies[ACCESS_COOKIE];
  if (!token) throw new AppError(authorization.ACCESS_TOKEN_MISSING);

  req.user = await sessionService.authenticate(token);
  next();
}

// Đăng nhập + đúng quyền admin (role đọc từ DB ở mỗi request). Gắn MỘT chỗ ở app.js cho mọi route quản trị
const requireAdmin = [auth, requireRole(ADMIN_ROLE)];

export { auth, requireAdmin };
