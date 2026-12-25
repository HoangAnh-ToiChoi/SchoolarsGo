import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

import { getGoogleClientId } from '~/configs/google.config.js';
import { SESSION_REVOKE_REASON } from '~/constants/auth.js';
import { AppError, authorization } from '~/constants/errors.js';
import authModel from '~/models/auth/auth.model.js';
import hashService from '~/utils/hash.js';
import disabledAccountService from './disabledAccount.service.js';
import loginLockService from './loginLock.service.js';
import sessionService from './session.service.js';

/**
 * Đăng nhập bằng Google. Token Google (ID token do nút "Đăng nhập với Google" trả về) chỉ dùng MỘT LẦN ở đây để biết
 * "đây đúng là chủ tài khoản Google có email X"; sau đó mở phiên bằng token riêng của app, y hệt đăng nhập mật khẩu.
 * Ảnh đại diện lấy từ Google ở mỗi lần đăng nhập (người dùng đổi ảnh Google thì app cũng đổi theo).
 */
class GoogleAuthService {
  #client = new OAuth2Client();

  /** password: chỉ cần khi email đã có tài khoản mật khẩu đã xác minh và chưa nối Google (lần nối đầu tiên). */
  async login(credential, userAgent, password = null) {
    const clientId = getGoogleClientId();
    if (!clientId) throw new AppError(authorization.GOOGLE_NOT_CONFIGURED);

    const profile = await this.#verify(credential, clientId);
    const user = await this.#findOrCreate(profile, password);
    if (user.is_active === false) disabledAccountService.reject(user);

    await authModel.updateLastLogin(user.id);
    return sessionService.start(user, userAgent);
  }

  // Thư viện Google kiểm chữ ký, hạn, nơi cấp và client ID. Token hỏng / giả / của app khác → null (giá trị dự phòng có chủ ý)
  async #verify(credential, clientId) {
    const ticket = await this.#client.verifyIdToken({ idToken: credential, audience: clientId }).catch(() => null);
    const payload = ticket?.getPayload();
    // Chỉ tin email Google đã xác minh: email chưa xác minh không được dùng để nối vào tài khoản có sẵn
    if (!payload?.sub || !payload.email || payload.email_verified !== true) throw new AppError(authorization.GOOGLE_TOKEN_INVALID);

    return {
      sub: payload.sub,
      email: payload.email.trim().toLowerCase(),
      name: payload.name || payload.email.split('@')[0],
      picture: payload.picture || null,
    };
  }

  // Đã nối Google → dùng luôn. Có tài khoản cùng email chưa nối → đã xác minh thì phải nhập mật khẩu mới nối,
  // chưa xác minh thì chủ Gmail giành lại. Chưa có gì → tạo tài khoản mới
  async #findOrCreate(profile, password) {
    const linked = await authModel.findByGoogleSub(profile.sub);
    if (linked) {
      if (linked.is_active === false) disabledAccountService.reject(linked);
      return this.#refreshProfile(linked, profile);
    }

    const existing = await authModel.findGoogleCandidateByEmail(profile.email);
    if (existing?.google_sub) throw new AppError(authorization.GOOGLE_ACCOUNT_MISMATCH);
    if (existing?.is_active === false) disabledAccountService.reject(existing);
    if (existing && !existing.email_verified_at) return this.#takeOverUnverified(existing, profile);
    if (existing) return this.#linkWithPassword(existing, profile, password);

    return this.#create(profile);
  }

  // Ghi google_sub (lần đầu), ảnh mới nhất, và coi email là đã xác minh (Google đã xác minh)
  async #refreshProfile(user, profile) {
    const changes = { google_sub: profile.sub };
    if (profile.picture) changes.avatar_url = profile.picture;
    if (!user.email_verified_at) changes.email_verified_at = new Date().toISOString();

    return authModel.updateGoogleLink(user.id, changes);
  }

  // Tài khoản mật khẩu đã xác minh: nối Google lần đầu phải đúng mật khẩu (sếp chốt 2026-12-07), sai thì đếm vào bộ khóa
  // đăng nhập như /auth/login để không dò mật khẩu qua đường này
  async #linkWithPassword(existing, profile, password) {
    if (!password) throw new AppError(authorization.googleLinkPasswordRequired(profile.email));

    const user = await authModel.findByEmailWithCredentials(profile.email);
    loginLockService.assertCanTry(user);
    const matches = await hashService.compare(password, user.password_hash);
    if (!matches) await loginLockService.rejectWrongPassword(user);
    await loginLockService.reset(user.id);

    return this.#refreshProfile(existing, profile);
  }

  // Tài khoản cùng email nhưng CHƯA xác minh có thể do người khác đăng ký trước bằng email này (chiếm trước tài khoản).
  // Chủ thật vừa chứng minh qua Google: đổi mật khẩu cũ thành ngẫu nhiên và đá mọi phiên cũ, người đăng ký trước mất quyền vào
  async #takeOverUnverified(user, profile) {
    const randomPassword = crypto.randomBytes(32).toString('hex');
    const passwordHash = await hashService.hash(randomPassword);
    await authModel.updatePasswordHash(user.id, passwordHash);
    await sessionService.endAllForUser(user.id, SESSION_REVOKE_REASON.GOOGLE_LINKED);

    return this.#refreshProfile(user, profile);
  }

  async #create(profile) {
    const randomPassword = crypto.randomBytes(32).toString('hex');
    const passwordHash = await hashService.hash(randomPassword);

    return authModel.createGoogleUser({
      email: profile.email,
      passwordHash,
      fullName: profile.name,
      googleSub: profile.sub,
      avatarUrl: profile.picture,
    });
  }
}

export default new GoogleAuthService();
