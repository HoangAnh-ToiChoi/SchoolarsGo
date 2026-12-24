import { AppError, authorization } from '~/constants/errors.js';
import { LOGIN_WARN_ATTEMPTS_LEFT } from '~/constants/auth.js';
import { attemptsAllowed, lockDurationMs, isBlockLevel, retryAfterSeconds } from '~/utils/auth/loginLockout.js';
import loginLockModel from '~/models/auth/loginLock.model.js';

// Khóa đăng nhập tăng dần theo email. Phần tính toán thuần nằm ở utils/auth/loginLockout.js.
class LoginLockService {
  // Gọi TRƯỚC khi so mật khẩu: đang bị khóa thì mật khẩu đúng cũng không vào được
  assertCanTry(user) {
    if (user.login_blocked_at) throw new AppError(authorization.LOGIN_BLOCKED);

    const retry = retryAfterSeconds(user.login_locked_until);
    if (retry > 0) throw new AppError(authorization.loginTempLocked(retry));
  }

  // Luôn ném lỗi: sai thường, sai kèm cảnh báo "sắp bị khóa", hoặc đúng lần này bị khóa / block
  async rejectWrongPassword(user) {
    const state = await loginLockModel.addFailure(user.id);
    if (!state) throw new AppError(authorization.INVALID_CREDENTIALS);

    const level = state.login_lock_level;
    const attemptsLeft = attemptsAllowed(level) - state.failed_login_count;
    if (attemptsLeft > 0) throw this.#wrongPasswordError(level, attemptsLeft);

    throw await this.#escalate(user.id, level);
  }

  reset(userId) {
    return loginLockModel.reset(userId);
  }

  #wrongPasswordError(level, attemptsLeft) {
    if (attemptsLeft > LOGIN_WARN_ATTEMPTS_LEFT) return new AppError(authorization.INVALID_CREDENTIALS);

    const nextLevel = level + 1;
    const lockMinutes = Math.round(lockDurationMs(nextLevel) / 60000);
    const willBlock = isBlockLevel(nextLevel);
    return new AppError(authorization.invalidCredentialsWarning({ attemptsLeft, willBlock, lockMinutes }));
  }

  async #escalate(userId, level) {
    const nextLevel = level + 1;
    const blocked = isBlockLevel(nextLevel);
    const lockedUntil = blocked ? null : new Date(Date.now() + lockDurationMs(nextLevel));
    const blockedAt = blocked ? new Date() : null;

    const applied = await loginLockModel.escalate(userId, level, { lockedUntil, blockedAt });
    if (!applied) return new AppError(authorization.INVALID_CREDENTIALS);
    if (blocked) return new AppError(authorization.LOGIN_BLOCKED);

    return new AppError(authorization.loginTempLocked(retryAfterSeconds(lockedUntil)));
  }
}

export default new LoginLockService();
