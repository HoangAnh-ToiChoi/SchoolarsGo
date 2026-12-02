import crypto from 'node:crypto';

import { sendResetEmail } from '~/configs/nodemailer.js';
import { toSessionUser } from '~/utils/sessionUser.js';
import { AppError, authorization } from '~/constants/errors.js';
import { RESET_TOKEN_TTL_MS, SESSION_REVOKE_REASON } from '~/constants/auth.js';
import authModel from '~/models/auth.model.js';
import hashService from '~/utils/hash.js';
import sessionService from './session.service.js';
import loginLockService from './loginLock.service.js';
import tokenService from './token.service.js';
import { getFrontendUrl } from '~/configs/app.config.js';

class AuthService {
  async register(email, password, fullName, userAgent) {
    if (await authModel.findByEmail(email)) throw new AppError(authorization.USER_EXISTS);

    const user = await authModel.createUser({ email, passwordHash: await hashService.hash(password), fullName });
    if (!user) throw new AppError(authorization.CREATE_USER_FAILED);

    const session = await sessionService.start(user, userAgent);

    return session;
  }

  async login(email, password, userAgent) {
    const user = await authModel.findByEmailWithCredentials(email);
    if (user) loginLockService.assertCanTry(user);
    await this.#verifyPassword(user, password);
    if (user.is_active === false) throw new AppError(authorization.ACCOUNT_LOCKED);

    await loginLockService.reset(user.id);
    await authModel.updateLastLogin(user.id);
    const session = await sessionService.start(user, userAgent);

    return session;
  }

  // Sai mật khẩu của email có thật thì đếm vào bộ khóa; email không tồn tại chỉ báo sai chung
  async #verifyPassword(user, password) {
    if (!user) throw new AppError(authorization.INVALID_CREDENTIALS);

    const matches = await hashService.compare(password, user.password_hash);
    if (!matches) await loginLockService.rejectWrongPassword(user);
  }

  async getMe(userId) {
    const user = await authModel.findById(userId);
    if (!user) throw new AppError(authorization.USER_NOT_FOUND);
    return toSessionUser(user);
  }

  async getAccount(userId) {
    const user = await authModel.findById(userId);
    if (!user) throw new AppError(authorization.USER_NOT_FOUND);
    return { email: user.email, phone: user.phone, date_of_birth: user.date_of_birth };
  }

  async refresh(rawToken) {
    return sessionService.refresh(rawToken);
  }

  async logout(rawToken) {
    return sessionService.end(rawToken);
  }

  async listSessions(userId, currentSessionId) {
    return sessionService.list(userId, currentSessionId);
  }

  async endSession(userId, sessionId) {
    return sessionService.endOne(userId, sessionId);
  }

  async forgotPassword(email) {
    const user = await authModel.findByEmail(email);
    if (!user) return;

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = tokenService.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();

    await authModel.saveResetToken(user.id, tokenHash, expiresAt);

    const frontendUrl = getFrontendUrl();
    await sendResetEmail(email, `${frontendUrl}/resetPassword?token=${rawToken}`);
  }

  async resetPassword(rawToken, newPassword) {
    const tokenHash = tokenService.hashToken(rawToken);
    const user = await authModel.findByResetToken(tokenHash);
    if (!user) throw new AppError(authorization.INVALID_RESET_TOKEN);
    if (new Date(user.reset_token_expires) < new Date()) throw new AppError(authorization.EXPIRED_RESET_TOKEN);
    if (user.is_active === false) throw new AppError(authorization.ACCOUNT_LOCKED);

    const passwordHash = await hashService.hash(newPassword);
    await authModel.clearResetToken(user.id, passwordHash);
    await sessionService.endAllForUser(user.id, SESSION_REVOKE_REASON.PASSWORD_RESET);
    await loginLockService.reset(user.id);
  }

  // Đổi xong thì các máy khác bị đá, máy đang dùng (sessionId) giữ nguyên
  async changePassword(userId, sessionId, currentPassword, newPassword) {
    const user = await authModel.findCredentialsById(userId);
    if (!user) throw new AppError(authorization.USER_NOT_FOUND);

    const matches = await hashService.compare(currentPassword, user.password_hash);
    if (!matches) throw new AppError(authorization.WRONG_CURRENT_PASSWORD);

    const passwordHash = await hashService.hash(newPassword);
    await authModel.updatePasswordHash(userId, passwordHash);
    await sessionService.endOthers(userId, sessionId);
  }
}

export default new AuthService();