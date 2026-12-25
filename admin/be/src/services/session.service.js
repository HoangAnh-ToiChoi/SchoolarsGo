import crypto from 'node:crypto';

import {
  ADMIN_DEVICE_PREFIX, ADMIN_ROLE, DEVICE_BROWSERS, DEVICE_PLATFORMS, DEVICE_UNKNOWN_BROWSER, DEVICE_UNKNOWN_PLATFORM,
  REFRESH_RACE_WINDOW_MS, SESSION_REVOKE_REASON, SESSION_TTL_MS,
} from '~/constants/auth.js';
import { AppError, authorization } from '~/constants/errors.js';
import sessionModel from '~/models/session.model.js';
import tokenService from './token.service.js';

// Phiên đăng nhập của chính admin đang dùng trang này. Xem / đá phiên người khác nằm ở sessionAdmin.service
class SessionService {
  async start(user, userAgent) {
    const sessionId = crypto.randomUUID();
    const refreshToken = tokenService.signRefresh({ userId: user.id, sessionId });

    await sessionModel.create({
      sessionId,
      userId: user.id,
      refreshTokenHash: tokenService.hashToken(refreshToken),
      expiresAt: this.#newExpiry(),
      deviceName: this.#deviceName(userAgent),
    });

    return this.#toResult(user, sessionId, refreshToken);
  }

  // Mỗi request đều hỏi DB: khóa tài khoản, hạ quyền, đăng xuất từ xa có hiệu lực ngay. Quyền không lấy từ token
  async authenticate(rawToken) {
    const claims = tokenService.verifyAccess(rawToken);
    const session = await sessionModel.findActiveWithUser(claims.sid);
    if (!session?.is_active) throw new AppError(authorization.SESSION_REVOKED);

    const { user_id: id, id: sid, role, email, full_name } = session;
    return { id, sid, role, email, full_name };
  }

  async refresh(rawToken) {
    if (!rawToken) throw new AppError(authorization.REFRESH_TOKEN_MISSING);

    const claims = tokenService.verifyRefresh(rawToken);
    const session = await sessionModel.findForRefresh(claims.sid);
    if (!session) throw new AppError(authorization.SESSION_REVOKED);

    const hash = tokenService.hashToken(rawToken);
    if (hash !== session.refresh_token_hash) return this.#handleReused(session, hash);

    const canStay = session.is_active && session.role === ADMIN_ROLE;
    if (!canStay) throw new AppError(authorization.SESSION_REVOKED);

    return this.#rotate(session, hash);
  }

  async end(rawToken) {
    if (!rawToken) return;

    try {
      const claims = tokenService.verifyRefresh(rawToken);
      await sessionModel.revoke(claims.sid, SESSION_REVOKE_REASON.LOGOUT);
    } catch (error) {
      // Token hỏng hoặc hết hạn thì coi như đã đăng xuất; lỗi DB vẫn báo
      if (!(error instanceof AppError)) throw error;
    }
  }

  async #rotate(session, currentHash) {
    const user = { id: session.user_id, email: session.email, full_name: session.full_name };
    const refreshToken = tokenService.signRefresh({ userId: user.id, sessionId: session.id });
    const updated = await sessionModel.rotate(session.id, {
      refreshTokenHash: tokenService.hashToken(refreshToken),
      previousTokenHash: currentHash,
      expiresAt: this.#newExpiry(),
    });
    // Tab khác vừa xoay xong trước mình
    if (!updated) throw new AppError(authorization.REFRESH_RACE);

    return this.#toResult(user, session.id, refreshToken);
  }

  async #handleReused(session, hash) {
    const rotatedAt = new Date(session.rotated_at).getTime();
    const isRace = session.previous_token_hash === hash && Date.now() - rotatedAt < REFRESH_RACE_WINDOW_MS;
    if (isRace) throw new AppError(authorization.REFRESH_RACE);

    await sessionModel.revoke(session.id, SESSION_REVOKE_REASON.REUSED);
    throw new AppError(authorization.REFRESH_TOKEN_REUSED);
  }

  #toResult(user, sessionId, refreshToken) {
    const accessToken = tokenService.signAccess({ userId: user.id, sessionId });
    return { accessToken, refreshToken, user: { id: user.id, email: user.email, full_name: user.full_name } };
  }

  #newExpiry() {
    return new Date(Date.now() + SESSION_TTL_MS);
  }

  #deviceName(userAgent = '') {
    const browser = this.#matchLabel(DEVICE_BROWSERS, userAgent, DEVICE_UNKNOWN_BROWSER);
    const platform = this.#matchLabel(DEVICE_PLATFORMS, userAgent, DEVICE_UNKNOWN_PLATFORM);
    return `${ADMIN_DEVICE_PREFIX} · ${browser} · ${platform}`;
  }

  #matchLabel(rules, text, fallback) {
    const rule = rules.find(([pattern]) => pattern.test(text));
    return rule ? rule[1] : fallback;
  }
}

export default new SessionService();
