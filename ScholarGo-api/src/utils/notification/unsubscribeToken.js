import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

import { getAuthSecrets } from '~/configs/jwt.config.js';

// Link "Hủy nhận mail gợi ý" trong mail học bổng mới và mail mời quay lại: không cần đăng nhập (người nhận có thể chưa / không đăng nhập được),
// nên token tự chứng minh: `<userId>.<HMAC-SHA256(userId)>`. Khóa HMAC tách từ JWT_ACCESS_SECRET kèm mục đích riêng,
// nên token này không dùng được vào việc khác và không cần thêm biến môi trường.
// Giữ nguyên chuỗi mục đích: đổi thì link trong mail tóm tắt thứ Hai đã gửi trước đây hết dùng được
const PURPOSE = 'scholarsgo:digest-unsubscribe';
const TOKEN_PATTERN = /^[0-9a-f-]{36}\.[0-9a-f]{64}$/;

function unsubscribeKey() {
  const { accessSecret } = getAuthSecrets();
  return createHash('sha256').update(`${PURPOSE}:${accessSecret}`).digest();
}

function signature(userId) {
  return createHmac('sha256', unsubscribeKey()).update(userId).digest('hex');
}

function createUnsubscribeToken(userId) {
  return `${userId}.${signature(userId)}`;
}

/** Token đúng → userId; sai / bị sửa → null. So chữ ký bằng timingSafeEqual để không đo thời gian đoán được. */
function readUnsubscribeToken(token) {
  if (!TOKEN_PATTERN.test(token ?? '')) return null;

  const [userId, given] = token.split('.');
  const expected = Buffer.from(signature(userId), 'hex');
  const actual = Buffer.from(given, 'hex');
  return timingSafeEqual(expected, actual) ? userId : null;
}

export { createUnsubscribeToken, readUnsubscribeToken };
