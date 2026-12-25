import { METRIC_MISSING } from '~/pages/chat/constants';

import { isCount } from './isMeasured';

const WHOLE = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

/** Số đếm (token, tài liệu) → "2.140": dấu chấm ngăn nghìn kiểu Việt Nam. */
export function formatCount(value) {
  return WHOLE.format(value);
}

/** Số đếm cho một ô của bảng: đếm được thì định dạng, không thì "chưa đo được". */
export function toCountText(value) {
  return isCount(value) ? formatCount(value) : METRIC_MISSING.notMeasured;
}
