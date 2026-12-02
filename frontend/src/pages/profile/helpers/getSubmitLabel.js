// Nhãn nút gửi form đổi mật khẩu theo trạng thái
export function getSubmitLabel({ isPending, hasError }) {
  if (isPending) return 'Đang đổi…';
  if (hasError) return 'Thử lại';
  return 'Đổi mật khẩu';
}
