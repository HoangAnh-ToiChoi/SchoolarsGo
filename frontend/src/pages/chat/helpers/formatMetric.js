// Định dạng số của bảng số đo theo kiểu Việt Nam (dấu phẩy thập phân, dấu chấm ngăn nghìn). Chỉ định dạng, không sửa giá trị
const WHOLE = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TWO_DECIMALS = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SIGNIFICANT = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 3 });

const SECOND_MS = 1000;
// Dưới 10 ms giữ một chữ số thập phân: bước chạy 0,1 ms không bị làm tròn thành 0
const WHOLE_MS_FROM = 10;
const SMALLEST_SHOWN_MS = 0.05;

/** Giá trị đo được: số hữu hạn, không âm. Thiếu, null hoặc sai kiểu → false, nơi gọi ghi chữ thay cho số (không ghi 0). */
export function isMeasured(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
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
