import { parseCountryCodes } from './parseCountryCodes';

// Bắt buộc ở server: để trống thì không gửi thay vì ghi chuỗi rỗng
const REQUIRED_FIELDS = ['title', 'provider', 'country', 'degree'];
// Cột số / ngày: xóa giá trị phải gửi null
const NULLABLE_FIELDS = ['amount', 'deadline', 'max_age'];
const NUMBER_FIELDS = ['amount', 'max_age'];

function toApiValue(key, value) {
  // Ô trống gửi [] để server lưu NULL (chưa rõ quốc tịch)
  if (key === 'eligible_nationalities') return parseCountryCodes(value);
  if (value === '') return NULLABLE_FIELDS.includes(key) ? null : '';
  return NUMBER_FIELDS.includes(key) ? Number(value) : value;
}

function isSent(key, value, initial) {
  if (!initial) return value !== '';
  if (value === '' && REQUIRED_FIELDS.includes(key)) return false;
  return String(value) !== String(initial[key] ?? '');
}

// Thêm mới gửi mọi ô đã điền. Sửa chỉ gửi trường đã đổi: trường admin không đụng tới giữ nguyên trong DB
export function toScholarshipPayload(form, { id, initial } = {}) {
  const changed = Object.entries(form).filter(([key, value]) => isSent(key, value, initial));
  const payload = Object.fromEntries(changed.map(([key, value]) => [key, toApiValue(key, value)]));
  return id ? { id, ...payload } : payload;
}
