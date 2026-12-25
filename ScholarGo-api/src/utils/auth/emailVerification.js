// Ai được coi là đã xác minh email. Dùng chung: đăng nhập (auth.service), mỗi request và làm mới phiên (session.service).
// Admin được miễn (sếp chốt 2026-12-04): tài khoản quản trị không phụ thuộc hộp thư hay Gmail để vào được.
import { ADMIN_ROLE } from '~/constants/auth.js';

function isEmailVerified(user) {
  return user.role === ADMIN_ROLE || Boolean(user.email_verified_at);
}

export { isEmailVerified };
