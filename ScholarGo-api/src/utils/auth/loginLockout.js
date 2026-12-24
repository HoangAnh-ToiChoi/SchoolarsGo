import {
  LOGIN_FIRST_LOCK_ATTEMPTS,
  LOGIN_NEXT_LOCK_ATTEMPTS,
  LOGIN_LOCK_BASE_MS,
  LOGIN_BLOCK_AT_LEVEL,
} from '~/constants/auth.js';

/** Số lần sai được phép ở mức hiện tại (level = số lần đã bị khóa; 0 là chưa bị khóa lần nào). */
function attemptsAllowed(level) {
  return level === 0 ? LOGIN_FIRST_LOCK_ATTEMPTS : LOGIN_NEXT_LOCK_ATTEMPTS;
}

/** Thời gian của lần khóa thứ `level` (1, 2, ...): 10 phút rồi gấp đôi mỗi lần. */
function lockDurationMs(level) {
  return LOGIN_LOCK_BASE_MS * 2 ** (level - 1);
}

/** Lần khóa thứ `level` là lần block hẳn email. */
function isBlockLevel(level) {
  return level >= LOGIN_BLOCK_AT_LEVEL;
}

/** Còn bao nhiêu giây nữa hết khóa tạm; 0 nếu không khóa hoặc đã hết. */
function retryAfterSeconds(lockedUntil, now = Date.now()) {
  if (!lockedUntil) return 0;

  const remainingMs = new Date(lockedUntil).getTime() - now;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export { attemptsAllowed, lockDurationMs, isBlockLevel, retryAfterSeconds };
