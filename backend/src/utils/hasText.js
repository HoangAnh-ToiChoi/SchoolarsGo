// Ký tự điều khiển, định dạng (khoảng trắng độ rộng 0, dấu chiều chữ, gạch nối mềm) và ô trống Hangul: có mà không thấy
const VISIBLE = /[^\s\p{Cc}\p{Cf}\u115F\u1160\u3164]/u;

/** Chuỗi có ít nhất một ký tự nhìn thấy được. */
function hasText(value) {
  return typeof value === 'string' && VISIBLE.test(value);
}

export default hasText;
