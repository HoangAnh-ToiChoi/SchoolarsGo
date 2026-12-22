import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { InformationCircleIcon } from '@heroicons/react/20/solid';

import AuthLayout from '~/layouts/authLayout';
import AuthField from '~/layouts/authLayout/components/authField';
import GoogleSignInButton from '~/components/common/googleSignInButton';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useLogin } from '~/hooks/useAuth';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { AUTH_SLOW_MS } from '~/utils/constants';
import { ROUTES } from '~/utils/routes';
import LoginNotice from '~/pages/login/components/loginNotice';
import { getLoginNotice } from '~/pages/login/helpers';
import { LOGIN_REASON_MESSAGES } from '~/pages/login/constants';
import { useRetryCountdown } from '~/pages/login/hooks';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const { mutate, isPending, error } = useLogin();
  const isSlow = useSlowLoading(isPending, AUTH_SLOW_MS);
  const location = useLocation();

  // Lỗi hiện ngay trên form (sai, sắp bị khóa, đang khóa, bị block); đang khóa tạm thì nút đăng nhập tắt tới khi hết giờ
  const notice = useMemo(() => getLoginNotice(error), [error]);
  const remainingSeconds = useRetryCountdown(notice?.retryAfterSeconds ?? 0, notice);
  const lockedOut = notice?.kind === 'locked' && remainingSeconds > 0;

  const reason = new URLSearchParams(location.search).get('reason');
  const reasonMessage = LOGIN_REASON_MESSAGES[reason];

  const handleSubmit = (e) => {
    e.preventDefault();
    mutate(form);
  };

  return (
    <AuthLayout
      title="Chào mừng quay lại"
      description="Đăng nhập để theo dõi học bổng đã lưu, gợi ý phù hợp và hạn nộp của bạn."
    >
      {reasonMessage && !notice && (
        <div role="status" className="mb-5 flex items-start gap-2.5 rounded-inner border border-soon-line bg-soon-bg p-3.5 text-ui text-soon-fg">
          <InformationCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{reasonMessage}</span>
        </div>
      )}

      <LoginNotice notice={notice} remainingSeconds={remainingSeconds} email={form.email} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="ban@email.com"
          required
        />

        <AuthField
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          placeholder="••••••••"
          required
          rightSlot={
            <Link
              to={ROUTES.forgotPassword}
              className="text-label font-semibold text-fg-muted transition-colors hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Quên mật khẩu?
            </Link>
          }
        />

        <Button type="submit" loading={isPending} disabled={lockedOut} className="mt-2 w-full">
          {isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>

        {isSlow && (
          <SlowLoading message="Máy chủ đang khởi động hoặc phản hồi chậm, vui lòng đợi thêm chút…" />
        )}
      </form>

      <GoogleSignInButton />

      <p className="mt-6 text-center text-ui text-fg-muted">
        Chưa có tài khoản?{' '}
        <Link to={ROUTES.register} className="font-semibold text-brand-600 transition-colors hover:text-brand-700">
          Tạo tài khoản
        </Link>
      </p>
    </AuthLayout>
  );
}
