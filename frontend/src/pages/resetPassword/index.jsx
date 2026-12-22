import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';

import AuthLayout from '~/layouts/authLayout';
import AuthField from '~/layouts/authLayout/components/authField';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useResetPassword } from '~/hooks/useAuth';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { AUTH_SLOW_MS, PASSWORD_MIN_LENGTH } from '~/utils/constants';
import { ROUTES } from '~/utils/routes';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [form, setForm] = useState({ password: '', confirm: '' });
  const { mutate, isPending } = useResetPassword();
  const isSlow = useSlowLoading(isPending, AUTH_SLOW_MS);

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
        <AuthField
          label="Mật khẩu mới"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          placeholder={`Ít nhất ${PASSWORD_MIN_LENGTH} ký tự`}
          hint={`Ít nhất ${PASSWORD_MIN_LENGTH} ký tự, nên kết hợp chữ và số.`}
          required
          minLength={PASSWORD_MIN_LENGTH}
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

        <Button type="submit" loading={isPending} disabled={mismatch} className="mt-2 w-full">
          {isPending ? 'Đang lưu…' : 'Lưu mật khẩu mới'}
        </Button>

        {isSlow && (
          <SlowLoading message="Máy chủ đang xử lý chậm hơn bình thường, vui lòng đợi thêm chút…" />
        )}
      </form>
    </AuthLayout>
  );
}
