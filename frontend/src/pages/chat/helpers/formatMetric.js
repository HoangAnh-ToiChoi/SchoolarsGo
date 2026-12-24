import { METRIC_MISSING } from '~/pages/chat/constants';
import { formatDate } from '~/utils/format';

// Định dạng số của bảng số đo theo kiểu Việt Nam (dấu phẩy thập phân, dấu chấm ngăn nghìn). Chỉ định dạng, không sửa giá trị:
// giá trị không dùng được thành chữ (METRIC_MISSING), không bao giờ thành một số khác
const WHOLE = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TWO_DECIMALS = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SIGNIFICANT = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 3 });

const SECOND_MS = 1000;
// Dưới 10 ms giữ một chữ số thập phân: bước chạy 0,1 ms không bị làm tròn thành 0
const WHOLE_MS_FROM = 10;
const SMALLEST_SHOWN_MS = 0.05;
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Giá trị đo được: số hữu hạn, không âm. Thiếu, null hoặc sai kiểu → false, nơi gọi ghi chữ thay cho số (không ghi 0). */
export function isMeasured(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** Số đếm được (token, tài liệu, thẻ nguồn): số nguyên không âm. Số lẻ như 4,5 là dữ liệu hỏng: không làm tròn thành một số chưa ai đếm. */
export function isCount(value) {
  return isMeasured(value) && Number.isInteger(value);
}

/** ms → "0 ms" · "< 0,1 ms" · "0,4 ms" · "612 ms" · "2,90 s". `brief` (dòng tóm tắt): giây lấy một chữ số thập phân, "2,9 s". */
export function formatDuration(ms, { brief = false } = {}) {
  if (Math.round(ms) >= SECOND_MS) return `${(brief ? ONE_DECIMAL : TWO_DECIMALS).format(ms / SECOND_MS)} s`;
  if (Math.round(ms * 10) / 10 >= WHOLE_MS_FROM) return `${WHOLE.format(ms)} ms`;
  if (ms === 0) return '0 ms';
  // Có chạy nhưng quá nhanh: ghi "0,0 ms" thì đọc thành không tốn thời gian
  if (ms < SMALLEST_SHOWN_MS) return '< 0,1 ms';
  return `${ONE_DECIMAL.format(ms)} ms`;
}

/** Số đếm (token, tài liệu) → "2.140". */
export function formatCount(value) {
  return WHOLE.format(value);
}

/** Chi phí → "0,000838 USD": ba chữ số có nghĩa, số rất nhỏ không bị làm tròn thành 0. */
export function formatUsd(value) {
  return `${value === 0 ? '0' : SIGNIFICANT.format(value)} USD`;
}

/** Ngày lịch 'yyyy-MM-dd' → "22/12/2026". Sai dạng hoặc ngày không có thật → null, nơi gọi ghi chữ thay cho ngày. */
export function formatDay(value) {
  if (typeof value !== 'string' || !CALENDAR_DAY.test(value)) return null;
  return formatDate(value) || null;
}

/** Thời gian (ms) cho một ô của bảng: đo được thì định dạng, không thì "chưa đo được". */
export function toDurationText(ms) {
  return isMeasured(ms) ? formatDuration(ms) : METRIC_MISSING.notMeasured;
}

/** Số đếm cho một ô của bảng: đếm được thì định dạng, không thì "chưa đo được". */
export function toCountText(value) {
  return isCount(value) ? formatCount(value) : METRIC_MISSING.notMeasured;
}

/**
 * Nhãn của một giá trị server gửi (mode, intent, rerank…), chỉ lấy khóa có trong bảng `labels`. Giá trị lạ, sai kiểu hoặc
 * trùng tên thuộc tính có sẵn của object ("constructor") → `fallback`: chuỗi của server không bao giờ được in nguyên văn.
 */
export function pickLabel(labels, key, fallback = METRIC_MISSING.unknown) {
  return typeof key === 'string' && Object.hasOwn(labels, key) ? labels[key] : fallback;
}
