/**
 * Câu trả lời chạy xong thì có được đưa con trỏ về ô nhập không. `composer` là khung nhập (form).
 * - Màn cảm ứng (`hasMouse` false): không, bàn phím ảo bật lên che câu trả lời vừa xong.
 * - Đang bôi chọn chữ: không, đổi focus là mất vùng chọn.
 * - Còn lại: được khi không ai giữ focus (nút vừa bấm đã biến mất hoặc bị khóa) hoặc focus đang ở chính khung nhập;
 *   người dùng đang ở chỗ khác có chủ ý (hộp thoại, ô tìm kiếm, link) thì không.
 */
export function canTakeFocus({ hasMouse, isSelecting, body, activeElement }, composer) {
  if (!hasMouse || isSelecting) return false;
  return !activeElement || activeElement === body || composer.contains(activeElement);
}
