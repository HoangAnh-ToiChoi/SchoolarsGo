import { ROUTES } from '~/utils/routes';
import { safeUrl } from '~/utils/security';

const SCHOLARSHIP_PATH = '/scholarships/';

// Đường dẫn nội bộ chỉ nhận dạng "/scholarships/<slug>": dựng lại bằng ROUTES (mã hóa slug), không tin nguyên chuỗi
function toScholarshipRoute(url) {
  const slug = url.slice(SCHOLARSHIP_PATH.length).split(/[?#]/)[0];
  if (!slug || slug.includes('/')) return null;
  try {
    return ROUTES.scholarshipDetail(decodeURIComponent(slug));
  } catch {
    return null;
  }
}

/**
 * Liên kết của một nguồn trích dẫn:
 * - `{ to }` học bổng trong ScholarsGo (mở bằng <Link>);
 * - `{ href }` trang ngoài đã qua safeUrl (mở tab mới);
 * - null khi không có đường dẫn dùng được (chỉ hiện tên nguồn).
 */
export function getSourceLink(source) {
  const url = typeof source?.url === 'string' ? source.url.trim() : '';
  const internal = url.startsWith(SCHOLARSHIP_PATH) ? toScholarshipRoute(url) : null;
  if (internal) return { to: internal };
  if (source?.kind === 'scholarship' && source.scholarshipId) return { to: ROUTES.scholarshipDetail(source.scholarshipId) };

  const href = safeUrl(url);
  return href ? { href } : null;
}
