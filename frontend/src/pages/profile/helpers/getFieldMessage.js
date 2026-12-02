// Lỗi hiện dưới một ô: lỗi kiểm tra phía FE trước, sai mật khẩu cũ (từ server) chỉ gắn vào ô "current"
export function getFieldMessage({ key, errors, wrongCurrent }) {
  if (errors[key]) return errors[key];
  if (key === 'current') return wrongCurrent;
  return '';
}
