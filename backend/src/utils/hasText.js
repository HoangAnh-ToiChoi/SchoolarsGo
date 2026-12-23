/** Chuỗi có ít nhất một ký tự nhìn thấy được. */
function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

export default hasText;
