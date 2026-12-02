import { PASSWORD_MIN_LENGTH } from '~/utils/constants';

// Kiểm form đổi mật khẩu; trả về lỗi theo từng ô (rỗng nghĩa là hợp lệ)
export function validateNewPassword({ current, next, confirm }) {
  const errors = {};
  if (!current) errors.current = 'Nhập mật khẩu hiện tại';

  if (next.length < PASSWORD_MIN_LENGTH) errors.next = `Mật khẩu mới tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`;
  else if (next === current) errors.next = 'Mật khẩu mới phải khác mật khẩu hiện tại';

  if (confirm !== next) errors.confirm = 'Mật khẩu nhập lại chưa khớp';
  return errors;
}
