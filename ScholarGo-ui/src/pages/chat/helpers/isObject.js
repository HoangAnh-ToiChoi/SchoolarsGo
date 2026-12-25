/** Object dạng `{ khóa: giá trị }` như JSON server gửi: không phải null, không phải mảng. */
export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
