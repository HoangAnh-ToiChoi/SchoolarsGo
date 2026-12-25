// Trạng thái khóa đăng nhập do nhập sai mật khẩu (khác với is_active là admin khóa tài khoản):
// 'blocked' bị block hẳn, 'locked' còn khóa tạm, null là không bị khóa. `now` truyền vào để hàm thuần.
export function getLoginLockState(user, now = Date.now()) {
  if (user?.login_blocked_at) return 'blocked';

  const lockedUntil = user?.login_locked_until ? new Date(user.login_locked_until).getTime() : 0;
  return lockedUntil > now ? 'locked' : null;
}
