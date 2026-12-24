import crypto from 'node:crypto';

import { toSessionUser } from '~/utils/auth/sessionUser.js';
import { AppError, authorization } from '~/constants/errors.js';
import {
  SESSION_TTL_MS,
  REFRESH_RACE_WINDOW_MS,
  DEVICE_BROWSERS,
  DEVICE_PLATFORMS,
  DEVICE_UNKNOWN_BROWSER,
  DEVICE_UNKNOWN_PLATFORM,
  SESSION_REVOKE_REASON,
} from '~/constants/auth.js';
import { isEmailVerified } from '~/utils/auth/emailVerification.js';
import sessionModel from '~/models/auth/session.model.js';
import authModel from '~/models/auth/auth.model.js';
import tokenService from './token.service.js';

class SessionService {
  async start(user, userAgent) {
    const sessionId = crypto.randomUUID();
    const refreshToken = tokenService.signRefresh({ userId: user.id, sessionId });

    await sessionModel.createWithLimit({
      sessionId,
      userId: user.id,
      refreshTokenHash: tokenService.hashToken(refreshToken),
      expiresAt: this.#newExpiry(),
      deviceName: this.#deviceName(userAgent),
    });

    const accessToken = tokenService.signAccess({ userId: user.id, sessionId, role: user.role });
    return { accessToken, refreshToken, user: toSessionUser(user) };
  }

  // Mỗi request có đăng nhập đều hỏi DB: khóa tài khoản, đổi role, đăng xuất máy khác có hiệu lực ngay.
  // Role lấy từ DB chứ không tin role trong token.
  async authenticate(rawToken) {
    const claims = tokenService.verifyAccess(rawToken);
    const session = await sessionModel.findActiveWithUser(claims.sid);
    if (!session || !session.is_active) throw new AppError(authorization.SESSION_REVOKED);
    // Phiên mở trước khi bật xác minh (hoặc người chưa xác minh) không dùng được API nào cần đăng nhập
    if (!isEmailVerified(session)) throw new AppError(authorization.EMAIL_NOT_VERIFIED);

    return { id: session.user_id, sid: session.id, role: session.role };
  }

  async refresh(rawToken) {
    if (!rawToken) throw new AppError(authorization.REFRESH_TOKEN_MISSING);

    const claims = tokenService.verifyRefresh(rawToken);
    const session = await sessionModel.findById(claims.sid);
    if (!session || session.revoked_at) throw new AppError(authorization.SESSION_REVOKED);

    const hash = tokenService.hashToken(rawToken);
    if (hash !== session.refresh_token_hash) return this.#handleReused(session, hash);

    const user = await authModel.findSessionUserById(claims.sub);
    if (!user || !user.is_active) {
      await sessionModel.revoke(session.id, SESSION_REVOKE_REASON.LOCKED);
      throw new AppError(authorization.SESSION_REVOKED);
    }
    if (!isEmailVerified(user)) throw new AppError(authorization.EMAIL_NOT_VERIFIED);

    return this.#rotate(session, user, hash);
  }

  async #rotate(session, user, currentHash) {
    const refreshToken = tokenService.signRefresh({ userId: user.id, sessionId: session.id });
    const updated = await sessionModel.rotate(session.id, {
      refreshTokenHash: tokenService.hashToken(refreshToken),
      previousTokenHash: currentHash,
      expiresAt: this.#newExpiry(),
      currentTokenHash: currentHash,
    });
    if (!updated) return this.#handleLostRotation(session.id, currentHash);

    const accessToken = tokenService.signAccess({ userId: user.id, sessionId: session.id, role: user.role });
    return { accessToken, refreshToken, user: toSessionUser(user) };
  }

  // Một tab khác vừa xoay xong trước mình: báo đua nhau thay vì thu hồi
  async #handleLostRotation(sessionId, hash) {
    const latest = await sessionModel.findById(sessionId);
    if (this.#isRecentRotation(latest, hash)) throw new AppError(authorization.REFRESH_RACE);

    throw new AppError(authorization.SESSION_REVOKED);
  }

  async #handleReused(session, hash) {
    if (this.#isRecentRotation(session, hash)) throw new AppError(authorization.REFRESH_RACE);

    await sessionModel.revoke(session.id, SESSION_REVOKE_REASON.REUSED);
    throw new AppError(authorization.REFRESH_TOKEN_REUSED);
  }

  #isRecentRotation(session, hash) {
    if (session?.previous_token_hash !== hash) return false;

    const rotatedAt = new Date(session.rotated_at).getTime();
    return Date.now() - rotatedAt < REFRESH_RACE_WINDOW_MS;
  }

  async end(rawToken) {
    if (!rawToken) return;

    try {
      const claims = tokenService.verifyRefresh(rawToken);
      await sessionModel.revoke(claims.sid, SESSION_REVOKE_REASON.LOGOUT);
    } catch (error) {
      if (error.code) return;
      throw error;
    }
  }

  endAllForUser(userId, reason) {
    return sessionModel.revokeAllForUser(userId, reason);
  }

  // Giữ phiên đang dùng, đá mọi máy còn lại
  endOthers(userId, currentSessionId) {
    return sessionModel.revokeOthersForUser(userId, currentSessionId, SESSION_REVOKE_REASON.PASSWORD_CHANGED);
  }

  async list(userId, currentSessionId) {
    const sessions = await sessionModel.listActive(userId);
    return sessions.map(session => ({ ...session, is_current: session.id === currentSessionId }));
  }

  async endOne(userId, sessionId) {
    const session = await sessionModel.revokeForUser(sessionId, userId, SESSION_REVOKE_REASON.LOGOUT);
    if (!session) throw new AppError(authorization.SESSION_NOT_FOUND);
  }

  #newExpiry() {
    return new Date(Date.now() + SESSION_TTL_MS);
  }

  #deviceName(userAgent = '') {
    const browser = this.#matchLabel(DEVICE_BROWSERS, userAgent, DEVICE_UNKNOWN_BROWSER);
    const platform = this.#matchLabel(DEVICE_PLATFORMS, userAgent, DEVICE_UNKNOWN_PLATFORM);
    return `${browser} · ${platform}`;
  }

  #matchLabel(rules, text, fallback) {
    const rule = rules.find(([pattern]) => pattern.test(text));
    return rule ? rule[1] : fallback;
  }
}

export default new SessionService();
