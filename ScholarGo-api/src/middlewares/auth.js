import sessionService from '~/services/auth/session.service.js';
import { AppError, authorization } from '~/constants/errors.js';

const extractToken = req => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.accessToken || null;
};

// Express 5 tự chuyển lỗi async sang errorHandle nên không cần try/catch/next
async function auth(req, res, next) {
  const token = extractToken(req);
  if (!token) throw new AppError(authorization.ACCESS_TOKEN_MISSING);

  req.user = await sessionService.authenticate(token);
  next();
}

// Token hỏng, hết hạn hoặc phiên đã chết thì coi như khách; lỗi hệ thống (DB sập) vẫn báo lỗi
async function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (token) req.user = await sessionService.authenticate(token).catch(swallowAuthError);
  next();
}

function swallowAuthError(error) {
  if (error instanceof AppError) return undefined;
  throw error;
}

export { auth, optionalAuth, extractToken };
