import crypto from 'node:crypto';

import { sendResetEmail, sendVerifyEmail, sendAccountExistsEmail } from '~/configs/email.js';
import { toSessionUser } from '~/utils/auth/sessionUser.js';
import { isEmailVerified } from '~/utils/auth/emailVerification.js';
import { AppError, authorization } from '~/constants/errors.js';
import { RESET_TOKEN_TTL_MS, VERIFY_TOKEN_TTL_MS, SESSION_REVOKE_REASON } from '~/constants/auth.js';
import authModel from '~/models/auth/auth.model.js';
import hashService from '~/utils/hash.js';
import sessionService from './session.service.js';
import loginLockService from './loginLock.service.js';
import disabledAccountService from './disabledAccount.service.js';
import tokenService from './token.service.js';
import { getFrontendUrl } from '~/configs/app.config.js';

class AuthService {
  /**
   * Đăng ký không mở phiên: phải bấm link xác minh rồi mới đăng nhập được.
   * Email mới hay đã có đều trả cùng một kết quả (không lộ email nào đã có tài khoản); chủ email đã có nhận mail báo.
   */
  async register(email, password, fullName) {
    // Băm mật khẩu cả khi email đã có: hai nhánh tốn thời gian như nhau, không đo thời gian để dò email được
    const passwordHash = await hashService.hash(password);
    const existing = await authModel.findVerificationByEmail(email);
    if (existing) {
      this.#inBackground(this.#notifyExisting(existing));
      return;
    }

    const user = await authModel.createUser({ email, passwordHash, fullName });
    if (!user) throw new AppError(authorization.CREATE_USER_FAILED);

    this.#inBackground(this.#issueVerification(user));
  }

  // Có tài khoản nhưng chưa xác minh: gửi lại link (người đăng ký lại chính là chủ email). Đã xác minh: báo "đã có tài khoản"
  async #notifyExisting(user) {
    if (user.is_active === false) return;
    if (!isEmailVerified(user)) return this.#issueVerification(user);

    const forgotLink = `${getFrontendUrl()}/forgotPassword`;
    await sendAccountExistsEmail(user.email, forgotLink);
  }

  // Token mới thay token cũ (link cũ hết tác dụng). DB chỉ giữ hash
  async #issueVerification(user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = tokenService.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS).toISOString();
    await authModel.saveVerifyToken(user.id, tokenHash, expiresAt);

    const verifyLink = `${getFrontendUrl()}/verifyEmail?token=${rawToken}`;
    await sendVerifyEmail(user.email, verifyLink);
  }

  // Gửi mail sau khi trả response: thời gian gửi mail không làm lộ nhánh nào đã chạy. Lỗi chỉ ghi mã, không ghi địa chỉ email
  #inBackground(task) {
    task.catch(err => console.warn('[Auth] Gửi mail xác minh thất bại:', err.code ?? err.message));
  }

  async verifyEmail(rawToken) {
    const tokenHash = tokenService.hashToken(rawToken);
    const user = await authModel.findByVerifyToken(tokenHash);
    if (!user) throw new AppError(authorization.INVALID_VERIFY_TOKEN);
    if (new Date(user.verify_token_expires) < new Date()) throw new AppError(authorization.EXPIRED_VERIFY_TOKEN);

    await authModel.markEmailVerified(user.id);
  }

  /** Luôn trả như nhau dù email có hay không, đã xác minh hay chưa. */
  async resendVerification(email) {
    const user = await authModel.findVerificationByEmail(email);
    const needsLink = user && user.is_active !== false && !isEmailVerified(user);
    if (needsLink) this.#inBackground(this.#issueVerification(user));
  }

  async login(email, password, userAgent) {
    const user = await authModel.findByEmailWithCredentials(email);
    if (user) loginLockService.assertCanTry(user);
    await this.#verifyPassword(user, password);
    if (user.is_active === false) disabledAccountService.reject(user);
    // Chỉ báo sau khi đúng mật khẩu: người không biết mật khẩu không dò được email nào chưa xác minh
    if (!isEmailVerified(user)) throw new AppError(authorization.EMAIL_NOT_VERIFIED);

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
    if (user.is_active === false) disabledAccountService.reject(user);

    const passwordHash = await hashService.hash(newPassword);
    await authModel.updatePasswordHash(user.id, passwordHash);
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