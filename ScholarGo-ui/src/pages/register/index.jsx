import { useState } from 'react';
import { Link } from 'react-router-dom';

import AuthLayout from '~/layouts/authLayout';
import AuthField from '~/layouts/authLayout/components/authField';
import AuthSubmit from '~/layouts/authLayout/components/authSubmit';
import NewPasswordField from '~/layouts/authLayout/components/newPasswordField';
import GoogleSignInButton from '~/components/common/googleSignInButton';
import { useRegister } from '~/hooks/useAuth';
import { ROUTES } from '~/utils/routes';
import CheckInbox from '~/pages/register/components/checkInbox';

export default function RegisterPage() {
  const [form, setForm] = useState({ email: '', password: '', full_name: '' });
  const { mutate, isPending, isSuccess } = useRegister();

  const handleSubmit = (e) => {
    e.preventDefault();
    mutate(form);
  };

  return (
    <AuthLayout
      title={isSuccess ? 'Kiểm tra hộp thư của bạn' : 'Tạo tài khoản'}
      description={
        isSuccess
          ? 'Hoàn tất xác minh email để bắt đầu sử dụng ScholarsGo.'
          : 'Miễn phí cho sinh viên. Tạo hồ sơ để nhận gợi ý học bổng và nhắc hạn nộp.'
      }
      headlineStart="Bắt đầu hành trình"
      headlineAccent="săn học bổng."
    >
      {isSuccess ? (
        <CheckInbox email={form.email} />
      ) : (
        <>
          <form onSubmit={handleSubmit} className="space-y-4">
            <AuthField
              label="Họ và tên"
              type="text"
              autoComplete="name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Nguyễn Văn A"
              required
            />

            <AuthField
              label="Email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="ban@email.com"
              required
            />

            <NewPasswordField
              label="Mật khẩu"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />

            <AuthSubmit isPending={isPending} label="Tạo tài khoản" pendingLabel="Đang tạo tài khoản…" />
          </form>

          <GoogleSignInButton text="signup_with" />

          <p className="mt-6 text-center text-ui text-fg-muted">
            Đã có tài khoản?{' '}
            <Link to={ROUTES.login} className="font-semibold text-brand-600 transition-colors hover:text-brand-700">
              Đăng nhập
            </Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
