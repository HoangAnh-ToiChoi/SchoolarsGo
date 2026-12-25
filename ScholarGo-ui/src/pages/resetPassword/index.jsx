import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';

import AuthLayout from '~/layouts/authLayout';
import AuthField from '~/layouts/authLayout/components/authField';
import AuthSubmit from '~/layouts/authLayout/components/authSubmit';
import NewPasswordField from '~/layouts/authLayout/components/newPasswordField';
import { Button } from '~/components/ui/button';
import { useResetPassword } from '~/hooks/useAuth';
import { ROUTES } from '~/utils/routes';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [form, setForm] = useState({ password: '', confirm: '' });
  const { mutate, isPending } = useResetPassword();

  const mismatch = Boolean(form.confirm) && form.password !== form.confirm;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mismatch) return;
    mutate({ token, password: form.password });
  };

  if (!token) {
    return (
      <AuthLayout backTo={ROUTES.login} backLabel="Đăng nhập" title="Đường dẫn không hợp lệ">
        <div role="alert" className="rounded-tile border border-urgent-line bg-brand-50 p-6 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-pill bg-surface text-danger-600">
            <ExclamationTriangleIcon className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-ui text-danger-600">
            Không tìm thấy mã đặt lại mật khẩu trong đường dẫn. Vui lòng yêu cầu đường dẫn mới.
          </p>
          <Button asChild className="mt-5 w-full">
            <Link to={ROUTES.forgotPassword}>Yêu cầu đường dẫn mới</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      backTo={ROUTES.login}
      backLabel="Đăng nhập"
      title="Đặt mật khẩu mới"
      description="Đường dẫn đặt lại mật khẩu có hiệu lực trong 1 giờ kể từ lúc gửi."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <NewPasswordField
          label="Mật khẩu mới"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />

        <AuthField
          label="Nhập lại mật khẩu"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          placeholder="Nhập lại mật khẩu mới"
          error={mismatch ? 'Hai mật khẩu chưa khớp.' : undefined}
          required
        />

        <AuthSubmit isPending={isPending} disabled={mismatch} label="Lưu mật khẩu mới" pendingLabel="Đang lưu…" />
      </form>
    </AuthLayout>
  );
}
