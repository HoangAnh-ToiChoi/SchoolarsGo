import { ALERT_TEXT_MAX, COVERAGES, DEGREES, LANGUAGES } from '~/utils/constants';
import { COUNTRY_LABELS, DEGREE_LABELS, labelOf } from '~/utils/scholarship';

// Các tham số tìm kiếm/lọc: trên URL trang chủ, trong bảng bộ lọc và trong theo dõi học bổng
export const FILTER_KEYS = ['search', 'country', 'degree', 'language', 'coverage', 'field', 'min_gpa', 'min_ielts', 'amount_min'];

// Danh sách 8 bộ lọc. Thêm/bớt bộ lọc chỉ cần sửa mảng này.
// options: 'countries' = lấy từ API; mảng = danh sách cố định
export const FILTER_FIELDS = [
  { key: 'country', label: 'Quốc gia', type: 'select', options: 'countries' },
  { key: 'degree', label: 'Bậc học', type: 'select', options: DEGREES },
  { key: 'language', label: 'Ngôn ngữ', type: 'select', options: LANGUAGES },
  { key: 'coverage', label: 'Mức tài trợ', type: 'select', options: COVERAGES },
  { key: 'field', label: 'Ngành học', type: 'text', placeholder: 'VD: Khoa học dữ liệu' },
  { key: 'min_gpa', label: 'GPA tối thiểu', type: 'number', placeholder: 'VD: 3.0', min: 0, max: 4, step: 0.1 },
  { key: 'min_ielts', label: 'IELTS tối thiểu', type: 'number', placeholder: 'VD: 6.5', min: 0, max: 9, step: 0.5 },
  { key: 'amount_min', label: 'Số tiền tối thiểu (USD)', type: 'number', placeholder: 'VD: 10000', min: 0, step: 500 },
];

const findField = (key) => FILTER_FIELDS.find((field) => field.key === key);

// Tên hiển thị của một giá trị lọc, chưa kèm tên bộ lọc
function getFilterValueLabel(key, value) {
  if (key === 'country') return labelOf(COUNTRY_LABELS, value);

  const options = findField(key)?.options;
  const option = Array.isArray(options) ? options.find((o) => o.value === value) : null;
  return option?.label ?? value;
}

// Nhãn hiển thị trên các nhãn bộ lọc đang bật
export function getFilterLabel(key, value) {
  const shown = getFilterValueLabel(key, value);

  if (key === 'search') return `Từ khóa: ${shown}`;
  if (key === 'min_gpa') return `GPA từ ${shown}`;
  if (key === 'min_ielts') return `IELTS từ ${shown}`;
  if (key === 'amount_min') return `Từ ${Number(shown).toLocaleString('vi-VN')} USD`;
  return `${findField(key)?.label ?? key}: ${shown}`;
}

// Giá trị tự nói rõ nó là gì thì câu tóm tắt bỏ tên bộ lọc: "Nhật Bản", không phải "Quốc gia: Nhật Bản"
const SELF_EXPLAINED_KEYS = ['country', 'language', 'coverage'];
// Câu tóm tắt đọc bậc học trước quốc gia: "Thạc sĩ · Nhật Bản"
const SUMMARY_KEYS = ['degree', ...FILTER_KEYS.filter((key) => key !== 'degree')];

function getSummaryPart(key, value) {
  if (key === 'degree') return labelOf(DEGREE_LABELS, value);
  if (SELF_EXPLAINED_KEYS.includes(key)) return getFilterValueLabel(key, value);
  return getFilterLabel(key, value);
}

/** Tóm tắt một bộ lọc thành một dòng: "Thạc sĩ · Nhật Bản · GPA từ 3". Không có tiêu chí → chuỗi rỗng. */
export function summarizeFilters(filters) {
  const usedKeys = SUMMARY_KEYS.filter((key) => filters?.[key]);
  return usedKeys.map((key) => getSummaryPart(key, filters[key])).join(' · ');
}

// Số 0 nghĩa là không lọc, giống backend
function isUsed(key, value) {
  if (findField(key)?.type === 'number') return Number(value) !== 0;
  return value !== '';
}

/** Chỉ giữ tiêu chí thật sự có giá trị, bỏ khoảng trắng thừa. */
export function pickUsedFilters(filters) {
  const entries = FILTER_KEYS.map((key) => [key, String(filters[key] ?? '').trim()]);
  return Object.fromEntries(entries.filter(([key, value]) => isUsed(key, value)));
}

// Nhiều học bổng không ghi ngành và số tiền nên theo dõi hai tiêu chí này dễ ít tin
const SPARSE_KEYS = ['field', 'amount_min'];

const TEXT_KEYS = ['search', 'field', 'country'];

// Cùng luật với backend: không quá dài, có ít nhất một chữ hoặc số
function isFollowableText(text) {
  return text.length <= ALERT_TEXT_MAX && /[\p{L}\p{N}]/u.test(text);
}

/** Tiêu chí chữ không theo dõi được (quá dài, toàn ký hiệu). Không có → undefined. */
export function findUnfollowableKey(usedFilters) {
  return TEXT_KEYS.find((key) => usedFilters[key] && !isFollowableText(usedFilters[key]));
}

/** Câu giải thích dưới nút theo dõi: vì sao nút tắt, hoặc cảnh báo ít thông báo. Không cần nói gì → null. */
export function getFollowHint(usedFilters) {
  if (Object.keys(usedFilters).length === 0) return 'Chọn ít nhất một bộ lọc hoặc nhập từ khóa để theo dõi.';

  const badKey = findUnfollowableKey(usedFilters);
  if (badKey) return `${findField(badKey)?.label ?? 'Từ khóa'} cần có chữ hoặc số và dài tối đa ${ALERT_TEXT_MAX} ký tự mới theo dõi được.`;
  if (!SPARSE_KEYS.some((key) => usedFilters[key])) return null;
  return 'Ít học bổng ghi rõ ngành học hoặc số tiền, nên bạn có thể nhận ít thông báo.';
}

// So giá trị như backend: số so theo số ("3" = 3), chữ so sau khi cắt khoảng trắng
function isSameValue(key, a, b) {
  if (findField(key)?.type === 'number') return Number(a) === Number(b);
  return String(a ?? '').trim() === String(b ?? '').trim();
}

/** Theo dõi có đúng bộ lọc đang chọn (cùng tiêu chí, cùng giá trị, không thừa không thiếu), không có → null. */
export function findFollowedAlert(alerts, usedFilters) {
  const keys = Object.keys(usedFilters);
  if (keys.length === 0) return null;
  return (alerts ?? []).find((alert) => {
    const alertFilters = pickUsedFilters(alert.filters ?? {});
    const alertKeys = Object.keys(alertFilters);
    return alertKeys.length === keys.length && keys.every((key) => isSameValue(key, alertFilters[key], usedFilters[key]));
  }) ?? null;
}

export function toQueryString(filters, page = 1) {
  const params = new URLSearchParams();
  FILTER_KEYS.forEach((key) => {
    const value = String(filters[key] ?? '').trim();
    if (value) params.set(key, value);
  });

  if (page > 1) params.set('page', String(page));
  const query = params.toString();

  return query ? `?${query}` : '';
}
