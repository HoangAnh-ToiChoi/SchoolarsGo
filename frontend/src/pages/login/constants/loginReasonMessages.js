// Thông báo khi bị đưa về trang đăng nhập (?reason=…, utils/session.js buildLoginUrl)
export const LOGIN_REASON_MESSAGES = Object.freeze({
  SESSION_REVOKED: 'Tài khoản của bạn đã đăng nhập trên thiết bị khác. Vui lòng đăng nhập lại.',
  EMAIL_NOT_VERIFIED: 'Tài khoản chưa xác minh email. Đăng nhập lại để gửi link xác minh mới, hoặc bấm link trong hộp thư.',
});
