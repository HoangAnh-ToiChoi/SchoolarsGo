// Phiên đăng nhập: refresh token và cookie refresh cùng sống 7 ngày, trượt theo mỗi lần làm mới.
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Hai tab cùng làm mới một lúc thì token cũ vẫn được thông qua trong khoảng này, quá thì coi là bị đánh cắp.
const REFRESH_RACE_WINDOW_MS = 30 * 1000;
const MAX_ACTIVE_SESSIONS = 3;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

// Đoán tên thiết bị từ User-Agent: gặp mẫu nào trước dùng mẫu đó (Edge và Chrome cùng chứa "Chrome/").
const DEVICE_BROWSERS = [
  [/Edg\//, 'Edge'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const DEVICE_PLATFORMS = [
  [/Windows/, 'Windows'],
  [/Mac OS/, 'macOS'],
  [/Android/, 'Android'],
  [/iPhone|iPad/, 'iOS'],
];
const DEVICE_UNKNOWN_BROWSER = 'Trình duyệt';
const DEVICE_UNKNOWN_PLATFORM = 'thiết bị khác';

// Lý do thu hồi phiên ghi vào user_sessions.revoked_reason
const SESSION_REVOKE_REASON = Object.freeze({
  LOGOUT: 'logout',
  REUSED: 'reused',
  LOCKED: 'locked',
  PASSWORD_RESET: 'password_reset',
  PASSWORD_CHANGED: 'password_changed',
});

export {
  SESSION_TTL_MS,
  REFRESH_RACE_WINDOW_MS,
  MAX_ACTIVE_SESSIONS,
  RESET_TOKEN_TTL_MS,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  DEVICE_BROWSERS,
  DEVICE_PLATFORMS,
  DEVICE_UNKNOWN_BROWSER,
  DEVICE_UNKNOWN_PLATFORM,
  SESSION_REVOKE_REASON,
};
