import { Navigate, useLocation } from 'react-router-dom';

import BrandWordmark from '~/components/brandWordmark';
import PageLoader from '~/components/pageLoader';
import { useMe } from '~/hooks/useSession';
import GoogleLoginButton from '~/pages/login/components/googleLoginButton';
import LoginForm from '~/pages/login/components/loginForm';
import { ROUTES } from '~/utils/routes';

export default function LoginPage() {
  const { state } = useLocation();
  const { data: me, isLoading } = useMe();

  if (isLoading) return <PageLoader />;
  // state.from do RequireAdmin ghi (pathname của router), không lấy từ URL nên không thành open redirect
  if (me) return <Navigate to={state?.from ?? ROUTES.dashboard} replace />;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas-dark p-4">
      <div className="w-full max-w-auth rounded-panel bg-surface p-6 sm:p-8">
        <BrandWordmark className="text-xl" />
        <h1 className="mt-6 text-page-title text-heading">Trang quản trị</h1>
        <p className="mb-6 mt-1 text-ui text-fg-muted">Đăng nhập bằng tài khoản có quyền quản trị viên.</p>
        <LoginForm />
        <GoogleLoginButton />
      </div>
    </main>
  );
}
