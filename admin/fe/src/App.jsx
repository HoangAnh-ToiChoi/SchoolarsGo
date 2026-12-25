import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import PageLoader from '~/components/pageLoader';
import RequireAdmin from '~/components/requireAdmin';
import AdminLayout from '~/layouts/adminLayout';
import LoginPage from '~/pages/login';
import { ROUTES } from '~/utils/routes';

const DashboardPage = lazy(() => import('~/pages/dashboard'));
const UsersPage = lazy(() => import('~/pages/users'));
const ScholarshipsPage = lazy(() => import('~/pages/scholarships'));
const ApplicationsPage = lazy(() => import('~/pages/applications'));
const IngestionPage = lazy(() => import('~/pages/ingestion'));
const NotificationsPage = lazy(() => import('~/pages/notifications'));
const SessionsPage = lazy(() => import('~/pages/sessions'));
const AuditLogsPage = lazy(() => import('~/pages/auditLogs'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path={ROUTES.login} element={<LoginPage />} />
        <Route element={<RequireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route path={ROUTES.dashboard} element={<DashboardPage />} />
            <Route path={ROUTES.users} element={<UsersPage />} />
            <Route path={ROUTES.scholarships} element={<ScholarshipsPage />} />
            <Route path={ROUTES.applications} element={<ApplicationsPage />} />
            <Route path={ROUTES.ingestion} element={<IngestionPage />} />
            <Route path={ROUTES.notifications} element={<NotificationsPage />} />
            <Route path={ROUTES.sessions} element={<SessionsPage />} />
            <Route path={ROUTES.auditLogs} element={<AuditLogsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to={ROUTES.dashboard} replace />} />
      </Routes>
    </Suspense>
  );
}
