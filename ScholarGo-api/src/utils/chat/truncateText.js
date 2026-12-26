const LONE_HIGH_SURROGATE = /[\uD800-\uDBFF]$/;

/**
 * Cắt chuỗi còn tối đa `max` ký tự mà không cắt đôi emoji. Emoji là hai mã UTF-16: giữ lại nửa đầu thì Postgres từ chối
 * cả dòng (JSON không hợp lệ).
 */
function truncateText(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max).replace(LONE_HIGH_SURROGATE, '');
}

export default truncateText;
