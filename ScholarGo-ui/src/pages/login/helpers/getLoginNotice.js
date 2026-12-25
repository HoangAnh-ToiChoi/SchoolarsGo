// Đổi lỗi đăng nhập thành thông báo hiện trên form. kind quyết định màu và phần đi kèm:
//   locked  bị khóa tạm, kèm đếm ngược · blocked  email bị khóa hẳn, kèm link Quên mật khẩu
//   warning sai nhưng sắp bị khóa · unverified  đúng mật khẩu nhưng chưa xác minh email, kèm nút gửi lại
//   error  sai thường hoặc lỗi khác
export function getLoginNotice(error) {
  if (!error) return null;

  const message = error.message;
  if (error.code === 'LOGIN_TEMP_LOCKED') return { kind: 'locked', message, retryAfterSeconds: error.details?.retry_after_seconds ?? 0 };
  if (error.code === 'EMAIL_NOT_VERIFIED') return { kind: 'unverified', message, retryAfterSeconds: 0 };
  if (error.code === 'LOGIN_BLOCKED') return { kind: 'blocked', message, retryAfterSeconds: 0 };
  if (error.details?.attempts_left) return { kind: 'warning', message, retryAfterSeconds: 0 };
  return { kind: 'error', message, retryAfterSeconds: 0 };
}
