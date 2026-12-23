import { ISO_COUNTRY_CODES } from './constants.js';

// Quốc tịch lưu và so bằng mã ISO 2 chữ (profiles.nationality, scholarships.eligible_nationalities); chỉ đổi sang tên khi hiển thị
const REGION_NAMES = new Intl.DisplayNames(['vi'], { type: 'region' });
const ISO_CODE_PATTERN = /^[A-Z]{2}$/;
const HOME_COUNTRY = 'VN';

/** "VN" → "Việt Nam". Giá trị không phải mã 2 chữ (dữ liệu cũ, chữ tự gõ) giữ nguyên để không ném RangeError. */
export function countryName(code) {
  const upper = String(code ?? '').trim().toUpperCase();
  if (!ISO_CODE_PATTERN.test(upper)) return code;

  return REGION_NAMES.of(upper) ?? upper;
}

/** "VN, LA" (chuỗi need / have của API xét điều kiện) → "Việt Nam, Lào". */
export function formatCountryList(text) {
  const codes = String(text).split(',');
  return codes.map((code) => countryName(code.trim())).join(', ');
}

function byLabel(a, b) {
  return a.label.localeCompare(b.label, 'vi');
}

function buildNationalityOptions() {
  const options = ISO_COUNTRY_CODES.map((code) => ({ value: code, label: countryName(code) }));
  const others = options.filter(({ value }) => value !== HOME_COUNTRY).sort(byLabel);
  const home = options.find(({ value }) => value === HOME_COUNTRY);

  return [home, ...others];
}

// Ô chọn quốc tịch: Việt Nam đứng đầu (đa số người dùng), còn lại theo tên tiếng Việt
export const NATIONALITY_OPTIONS = buildNationalityOptions();
