import { METRIC_MISSING } from '~/pages/chat/constants';

import { isMeasured } from './isMeasured';

// Số của bảng số đo ghi theo kiểu Việt Nam (dấu phẩy thập phân, dấu chấm ngăn nghìn). Chỉ định dạng, không sửa giá trị:
// giá trị không dùng được thành chữ (METRIC_MISSING), không bao giờ thành một số khác
const WHOLE = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TWO_DECIMALS = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SECOND_MS = 1000;
// Dưới 10 ms giữ một chữ số thập phân: bước chạy 0,1 ms không bị làm tròn thành 0
const WHOLE_MS_FROM = 10;
const SMALLEST_SHOWN_MS = 0.05;

/** ms → "0 ms" · "< 0,1 ms" · "0,4 ms" · "612 ms" · "2,90 s". `brief` (dòng tóm tắt): giây lấy một chữ số thập phân, "2,9 s". */
export function formatDuration(ms, { brief = false } = {}) {
  if (Math.round(ms) >= SECOND_MS) return `${(brief ? ONE_DECIMAL : TWO_DECIMALS).format(ms / SECOND_MS)} s`;
  if (Math.round(ms * 10) / 10 >= WHOLE_MS_FROM) return `${WHOLE.format(ms)} ms`;
  if (ms === 0) return '0 ms';
  // Có chạy nhưng quá nhanh: ghi "0,0 ms" thì đọc thành không tốn thời gian
  if (ms < SMALLEST_SHOWN_MS) return '< 0,1 ms';
  return `${ONE_DECIMAL.format(ms)} ms`;
}

/** Thời gian (ms) cho một ô của bảng: đo được thì định dạng, không thì "chưa đo được". */
export function toDurationText(ms) {
  return isMeasured(ms) ? formatDuration(ms) : METRIC_MISSING.notMeasured;
}
