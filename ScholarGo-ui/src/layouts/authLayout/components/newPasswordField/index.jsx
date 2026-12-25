import AuthField from '~/layouts/authLayout/components/authField';
import { PASSWORD_MIN_LENGTH } from '~/utils/constants';

// Ô đặt mật khẩu mới (đăng ký, đặt lại mật khẩu) kèm yêu cầu độ dài
export default function NewPasswordField({ label, value, onChange }) {
  return (
    <AuthField
      label={label}
      type="password"
      autoComplete="new-password"
      value={value}
      onChange={onChange}
      placeholder={`Ít nhất ${PASSWORD_MIN_LENGTH} ký tự`}
      hint={`Ít nhất ${PASSWORD_MIN_LENGTH} ký tự, nên kết hợp chữ và số.`}
      required
      minLength={PASSWORD_MIN_LENGTH}
    />
  );
}
