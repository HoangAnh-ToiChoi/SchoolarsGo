import { Navigate, Outlet, useLocation } from 'react-router-dom';

import PageLoader from '~/components/pageLoader';
import StatusPanel from '~/components/statusPanel';
import { useMe } from '~/hooks/useSession';
import { ROUTES } from '~/utils/routes';

// Chỉ để đưa người chưa đăng nhập về trang đăng nhập. Chặn thật nằm ở server (requireAdmin trong admin/be/src/app.js)
export default function RequireAdmin() {
  const location = useLocation();
  const { data: me, isPending, fetchStatus, error, refetch } = useMe();

  if (error) return <main className="h-dvh"><StatusPanel message={error.message} onRetry={refetch} /></main>;
  if (isPending && fetchStatus === 'paused') return <main className="h-dvh"><StatusPanel isOffline onRetry={refetch} /></main>;
  if (isPending) return <PageLoader />;
  if (!me) return <Navigate to={ROUTES.login} replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
