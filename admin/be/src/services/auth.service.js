import crypto from 'node:crypto';

import { ADMIN_ROLE } from '~/constants/auth.js';
import { AppError, authorization } from '~/constants/errors.js';
import userModel from '~/models/user.model.js';
import hashService from '~/utils/hash.js';
import loginLockService from './loginLock.service.js';
import sessionService from './session.service.js';

class AuthService {
  // Mật khẩu băm giả để email không có quyền cũng tốn thời gian so như email admin
  #decoyHash = null;

  async login(email, password, userAgent) {
    const user = await userModel.findCredentialsByEmail(email);
    if (user?.role !== ADMIN_ROLE) return this.#rejectOutsider(password);

    loginLockService.assertCanTry(user);
    const matches = await hashService.compare(password, user.password_hash);
    if (!matches) await loginLockService.rejectWrongPassword(user);
    if (!user.is_active) throw new AppError(authorization.ACCOUNT_LOCKED);

    await loginLockService.reset(user.id);
    await userModel.updateLastLogin(user.id);

    return sessionService.start(user, userAgent);
  }

  refresh(rawToken) {
    return sessionService.refresh(rawToken);
  }

  logout(rawToken) {
    return sessionService.end(rawToken);
  }

  // Email không tồn tại và tài khoản sinh viên nhận cùng một câu, dù mật khẩu đúng hay sai:
  // trang admin không trở thành chỗ dò mật khẩu của sinh viên
  async #rejectOutsider(password) {
    this.#decoyHash ??= hashService.hash(crypto.randomUUID());
    const decoy = await this.#decoyHash;
    await hashService.compare(password, decoy);
    throw new AppError(authorization.INVALID_CREDENTIALS);
  }
}

export default new AuthService();
