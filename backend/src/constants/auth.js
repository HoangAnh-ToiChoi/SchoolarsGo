// Access token và cookie access sống 15 phút (JWT exp và Max-Age của cookie cùng lấy từ đây)
const ACCESS_TTL_MS = 15 * 60 * 1000;
// Phiên đăng nhập: refresh token và cookie refresh cùng sống 7 ngày, trượt theo mỗi lần làm mới.
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Hai tab cùng làm mới một lúc thì token cũ vẫn được thông qua trong khoảng này, quá thì coi là bị đánh cắp.
const REFRESH_RACE_WINDOW_MS = 30 * 1000;
const MAX_ACTIVE_SESSIONS = 3;
// Ghi last_used_at theo request nhưng tối đa mỗi phút một lần mỗi phiên, để không ghi DB ở mọi request
const SESSION_TOUCH_INTERVAL_SECONDS = 60;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
// Link xác minh email sống 24 giờ
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_MIN_LENGTH = 8;
// aud riêng để access và refresh token không dùng lẫn được (token Realtime dùng aud 'authenticated' của Supabase)
const ACCESS_AUDIENCE = 'scholarsgo:access';
const REFRESH_AUDIENCE = 'scholarsgo:refresh';
// Token cấp trước khi có aud vẫn được nhận tới mốc này (refresh token sống 7 ngày); qua mốc thì bắt buộc aud.
// Sau mốc có thể xóa hằng số này và nhánh tương ứng trong token.service.
const LEGACY_NO_AUDIENCE_UNTIL_MS = Date.parse('2026-12-31T00:00:00+07:00');

// Khóa đăng nhập theo email (docs/authSession/plan.md): sai 10 lần thì khóa 10 phút, rồi cứ sai thêm 5 lần
// là khóa lần nữa với thời gian gấp đôi (20 phút); lần khóa thứ 3 thì block email tới khi đặt lại mật khẩu.
const LOGIN_FIRST_LOCK_ATTEMPTS = 10;
const LOGIN_NEXT_LOCK_ATTEMPTS = 5;
const LOGIN_LOCK_BASE_MS = 10 * 60 * 1000;
const LOGIN_BLOCK_AT_LEVEL = 3;
// Còn từng này lần sai là bắt đầu cảnh báo "sắp bị khóa"
const LOGIN_WARN_ATTEMPTS_LEFT = 3;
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
  ROLE_CHANGED: 'role_changed',
  PASSWORD_RESET: 'password_reset',
  PASSWORD_CHANGED: 'password_changed',
});

export {
  ACCESS_TTL_MS,
  SESSION_TTL_MS,
  REFRESH_RACE_WINDOW_MS,
  MAX_ACTIVE_SESSIONS,
  SESSION_TOUCH_INTERVAL_SECONDS,
  RESET_TOKEN_TTL_MS,
  VERIFY_TOKEN_TTL_MS,
  PASSWORD_MIN_LENGTH,
  ACCESS_AUDIENCE,
  REFRESH_AUDIENCE,
  LEGACY_NO_AUDIENCE_UNTIL_MS,
  LOGIN_FIRST_LOCK_ATTEMPTS,
  LOGIN_NEXT_LOCK_ATTEMPTS,
  LOGIN_LOCK_BASE_MS,
  LOGIN_BLOCK_AT_LEVEL,
  LOGIN_WARN_ATTEMPTS_LEFT,
  PASSWORD_MAX_LENGTH,
  DEVICE_BROWSERS,
  DEVICE_PLATFORMS,
  DEVICE_UNKNOWN_BROWSER,
  DEVICE_UNKNOWN_PLATFORM,
  SESSION_REVOKE_REASON,
};
