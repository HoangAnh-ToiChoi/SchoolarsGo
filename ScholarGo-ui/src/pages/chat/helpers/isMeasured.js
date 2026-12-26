/** Giá trị đo được: số hữu hạn, không âm. Thiếu, null hoặc sai kiểu → false, nơi gọi ghi chữ thay cho số (không ghi 0). */
export function isMeasured(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** Số đếm được (token, tài liệu, thẻ tài liệu): số nguyên không âm. Số lẻ như 4,5 là dữ liệu hỏng: không làm tròn thành một số chưa ai đếm. */
export function isCount(value) {
  return isMeasured(value) && Number.isInteger(value);
}
