import { useState } from 'react';
import { EnvelopeOpenIcon } from '@heroicons/react/24/outline';

import AuthLayout from '~/layouts/authLayout';
import AuthField from '~/layouts/authLayout/components/authField';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useForgotPassword } from '~/hooks/useAuth';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { AUTH_SLOW_MS } from '~/utils/constants';
import { ROUTES } from '~/utils/routes';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const { mutate, isPending } = useForgotPassword({ onSuccess: () => setSubmitted(true) });
  const isSlow = useSlowLoading(isPending, AUTH_SLOW_MS);

  const handleSubmit = (e) => {
    e.preventDefault();
    mutate(email, { onSuccess: () => setSubmitted(true) });
  };

  return (
    <AuthLayout
      backTo={ROUTES.login}
      backLabel="Đăng nhập"
      title={submitted ? 'Kiểm tra hộp thư của bạn' : 'Quên mật khẩu'}
      description={
        submitted
          ? 'Đường dẫn đặt lại mật khẩu đã được gửi nếu email tồn tại trong hệ thống.'
          : 'Nhập email đăng ký tài khoản để nhận đường dẫn đặt lại mật khẩu.'
      }
      headlineStart="Quay lại nhanh,"
      headlineAccent="không lỡ hạn nộp."
    >
      {submitted ? (
        <div role="status" className="rounded-tile border border-line bg-canvas p-6 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-pill bg-open-bg text-open-fg">
            <EnvelopeOpenIcon className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-ui text-fg-secondary">
            Mở hộp thư của <span className="break-all font-semibold text-heading">{email}</span> và bấm vào đường dẫn đặt
            lại mật khẩu. Đường dẫn có hiệu lực trong 1 giờ.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@email.com"
            required
          />
          <Button type="submit" loading={isPending} className="mt-2 w-full">
            {isPending ? 'Đang gửi…' : 'Gửi đường dẫn'}
          </Button>
          {isSlow && (
            <SlowLoading message="Đang gửi email xác nhận, máy chủ phản hồi hơi chậm…" />
          )}
        </form>
      )}
    </AuthLayout>
  );
}
