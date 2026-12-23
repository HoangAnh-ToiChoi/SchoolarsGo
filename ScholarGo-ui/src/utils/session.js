import { ROUTES } from './routes.js';

/** Đường dẫn trong app tới trang đăng nhập, đăng nhập xong quay lại đúng `pathname + search + hash` (dùng với <Link> / <Navigate>). */
export function buildLoginPath(pathname, search = '', hash = '') {
  const redirect = encodeURIComponent(`${pathname}${search}${hash}`);
  return `${ROUTES.login}?redirect=${redirect}`;
}

/**
 * URL trang đăng nhập khi phiên hết hạn. `pathname` của trình duyệt có cả base (`/SchoolarsGo/`)
 * còn router đã gắn `basename`: phải bỏ base khỏi `redirect`, nếu không sẽ về `/SchoolarsGo/SchoolarsGo/...`.
 */
// Lý do trang đăng nhập hiện thông báo riêng (pages/login)
const LOGIN_REASON_CODES = ['SESSION_REVOKED', 'EMAIL_NOT_VERIFIED'];

export function buildLoginUrl({ base, pathname, search, hash = '', code }) {
  const basePath = base.replace(/\/$/, '');
  const insideBase = basePath && pathname.startsWith(`${basePath}/`);
  const appPath = insideBase ? pathname.slice(basePath.length) : pathname;
  const loginPath = buildLoginPath(appPath, search, hash);
  const reason = LOGIN_REASON_CODES.includes(code) ? `&reason=${code}` : '';

  return `${basePath}${loginPath}${reason}`;
}

// Trình duyệt coi "\" như "/" và bỏ ký tự điều khiển (tab, xuống dòng): "/\evil.com", "/<tab>/evil.com" thành "//evil.com"
function hasUnsafeChar(path) {
  return [...path].some((ch) => ch === '\\' || ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);
}

// Quay lại trang đăng nhập / đăng ký sau khi đã đăng nhập là vòng lặp vô nghĩa
const AUTH_PATHS = [ROUTES.login, ROUTES.register];

function isAuthPage(path) {
  const pathname = path.split(/[?#]/)[0];
  return AUTH_PATHS.includes(pathname);
}

/** Đường dẫn quay lại sau đăng nhập (`?redirect=`): chỉ nhận đường dẫn nội bộ, không phải trang đăng nhập; còn lại về `fallback`. */
export function safeRedirectPath(requested, fallback) {
  const internal = requested?.startsWith('/') && !requested.startsWith('//');
  return internal && !hasUnsafeChar(requested) && !isAuthPage(requested) ? requested : fallback;
}
