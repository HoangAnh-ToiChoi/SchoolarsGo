import { ALERT_FILTER_KEYS } from '~/constants/alert.js';

/** Chuỗi nhận dạng một bộ lọc, không phụ thuộc thứ tự khóa (jsonb trả khóa theo thứ tự riêng). */
function alertFilterKey(filters) {
  const values = ALERT_FILTER_KEYS.map(key => filters[key] ?? null);
  return JSON.stringify(values);
}

/** Bỏ khoảng trắng thừa và tiêu chí trống (chuỗi rỗng, số 0): trang chủ cũng coi chúng là không lọc. */
function compactFilters(filters) {
  const trimmed = Object.entries(filters).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]);
  const used = trimmed.filter(([, value]) => value);
  return Object.fromEntries(used);
}

export { alertFilterKey, compactFilters };
