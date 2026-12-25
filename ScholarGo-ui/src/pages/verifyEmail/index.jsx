import { useSearchParams } from 'react-router-dom';

import AuthLayout from '~/layouts/authLayout';
import VerifyResult from '~/pages/verifyEmail/components/verifyResult';
import { getVerifyView } from '~/pages/verifyEmail/helpers';
import { useVerifyEmail } from '~/pages/verifyEmail/hooks';
import { ROUTES } from '~/utils/routes';

// Trang mở từ đường dẫn trong email xác minh (/verifyEmail?token=…). Chỉ ghép component, gọi API qua hook.
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const { isSuccess, error, refetch } = useVerifyEmail(token);
  const view = getVerifyView({ token, isSuccess, error });

  return (
    <AuthLayout
      backTo={ROUTES.login}
      backLabel="Đăng nhập"
      title="Xác minh email"
      description="Kiểm tra trạng thái xác minh địa chỉ email tài khoản ScholarsGo của bạn."
    >
      <div className="rounded-tile border border-line bg-canvas p-6">
        {view === 'loading' ? (
          <div role="status" className="flex flex-col items-center gap-3 py-6 text-ui text-fg-muted">
            <div className="size-8 animate-spin rounded-pill border-2 border-line-strong border-t-brand-600" aria-hidden="true" />
            <span>Đang xác minh email…</span>
          </div>
        ) : (
          <VerifyResult view={view} message={error?.message} onRetry={() => refetch()} />
        )}
      </div>
    </AuthLayout>
  );
}
