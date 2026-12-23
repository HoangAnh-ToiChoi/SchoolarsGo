// Luật khóa đăng nhập phải giống ScholarGo-api/src/constants/auth.js: hai server cùng ghi một bộ đếm trong bảng users
const LOGIN_FIRST_LOCK_ATTEMPTS = 10;
const LOGIN_NEXT_LOCK_ATTEMPTS = 5;
const LOGIN_LOCK_BASE_MS = 10 * 60 * 1000;
const LOGIN_BLOCK_AT_LEVEL = 3;
const LOGIN_WARN_ATTEMPTS_LEFT = 3;

const ACCESS_TTL_MS = 15 * 60 * 1000;
// Phiên admin ngắn hơn web sinh viên (7 ngày): không dùng nửa ngày thì phải đăng nhập lại
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
// Hai tab cùng làm mới một lúc: token cũ còn được thông qua trong khoảng này, quá thì coi là bị đánh cắp
const REFRESH_RACE_WINDOW_MS = 30 * 1000;
const SESSION_TOUCH_INTERVAL_SECONDS = 60;

// Tên cookie riêng: trình duyệt không tách cookie theo cổng, trùng tên thì admin và web sinh viên đè nhau
const ACCESS_COOKIE = 'adminAccessToken';
const REFRESH_COOKIE = 'adminRefreshToken';
// aud riêng: kể cả lỡ đặt trùng khóa JWT, token của bên này cũng không dùng được ở bên kia
const ACCESS_AUDIENCE = 'scholarsgo-admin:access';
const REFRESH_AUDIENCE = 'scholarsgo-admin:refresh';

const ADMIN_ROLE = 'admin';
const USER_ROLES = Object.freeze(['user', 'admin']);
const PASSWORD_MAX_LENGTH = 128;

// Trang "Thiết bị" của web sinh viên và trang Phiên đăng nhập nhận ra phiên quản trị nhờ tiền tố này
const ADMIN_DEVICE_PREFIX = 'Quản trị';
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

const SESSION_REVOKE_REASON = Object.freeze({
  LOGOUT: 'logout',
  REUSED: 'reused',
  LOCKED: 'locked',
  ROLE_CHANGED: 'role_changed',
  ADMIN_REVOKED: 'admin_revoked',
});

export {
  LOGIN_FIRST_LOCK_ATTEMPTS, LOGIN_NEXT_LOCK_ATTEMPTS, LOGIN_LOCK_BASE_MS, LOGIN_BLOCK_AT_LEVEL, LOGIN_WARN_ATTEMPTS_LEFT,
  ACCESS_TTL_MS, SESSION_TTL_MS, REFRESH_RACE_WINDOW_MS, SESSION_TOUCH_INTERVAL_SECONDS,
  ACCESS_COOKIE, REFRESH_COOKIE, ACCESS_AUDIENCE, REFRESH_AUDIENCE,
  ADMIN_ROLE, USER_ROLES, PASSWORD_MAX_LENGTH,
  ADMIN_DEVICE_PREFIX, DEVICE_BROWSERS, DEVICE_PLATFORMS, DEVICE_UNKNOWN_BROWSER, DEVICE_UNKNOWN_PLATFORM,
  SESSION_REVOKE_REASON,
};
