import { createHash } from 'node:crypto';

import { GRAVATAR_BASE_URL, GRAVATAR_SIZE, GRAVATAR_DEFAULT } from '~/constants/auth.js';

// Ảnh Gravatar của email. Chỉ gửi bản băm SHA-256 ra ngoài (trình duyệt tải ảnh), không gửi email
function gravatarUrl(email) {
  const normalized = String(email).trim().toLowerCase();
  const hash = createHash('sha256').update(normalized).digest('hex');
  return `${GRAVATAR_BASE_URL}${hash}?s=${GRAVATAR_SIZE}&d=${GRAVATAR_DEFAULT}`;
}

// Ảnh người dùng tự đặt ưu tiên; chưa có thì dùng Gravatar theo email; không có email thì null (FE hiện chữ cái đầu)
function avatarOf(user) {
  if (user.avatar_url) return user.avatar_url;
  return user.email ? gravatarUrl(user.email) : null;
}

const toSessionUser = user => ({
  id: user.id,
  full_name: user.full_name,
  avatar_url: avatarOf(user),
  role: user.role,
});

export { toSessionUser };
