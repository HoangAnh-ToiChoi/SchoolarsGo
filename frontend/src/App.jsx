import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import UserLayout from '~/layouts/userLayout';
import ErrorBoundary from '~/components/common/errorBoundary';
import ProtectedRoute from '~/components/common/ProtectedRoute';
import PageLoader from '~/components/common/pageLoader';
import { selectAuthLoading, selectIsAdmin, selectIsAuthenticated } from '~/store/slices/authSlice';
import { PAGE_LOADERS } from '~/pageLoaders';
import { useSessionBootstrap } from '~/hooks/useAuth';
import { resolveRootView } from '~/pages/landing/helpers';
import { ROUTES } from '~/utils/routes';
import { buildLoginPath } from '~/utils/session';

// Mỗi trang là một thư mục pages/<tên>/index.jsx, tải lười để giảm dung lượng lần đầu (hàm tải ở pageLoaders.js)
const HomePage = lazy(PAGE_LOADERS.home);
const LandingPage = lazy(PAGE_LOADERS.landing);
const ScholarshipDetailPage = lazy(PAGE_LOADERS.scholarshipDetail);
const LoginPage = lazy(PAGE_LOADERS.login);
const RegisterPage = lazy(PAGE_LOADERS.register);
const ForgotPasswordPage = lazy(PAGE_LOADERS.forgotPassword);
const ResetPasswordPage = lazy(PAGE_LOADERS.resetPassword);
const VerifyEmailPage = lazy(PAGE_LOADERS.verifyEmail);
const ApplicationsPage = lazy(PAGE_LOADERS.applications);
const ApplicationDetailPage = lazy(PAGE_LOADERS.applicationDetail);
const SavedPage = lazy(PAGE_LOADERS.saved);
const DashboardPage = lazy(PAGE_LOADERS.dashboard);
const ProfilePage = lazy(PAGE_LOADERS.profile);
const DeadlinesPage = lazy(PAGE_LOADERS.deadlines);
const RecommendPage = lazy(PAGE_LOADERS.recommend);
const ComparePage = lazy(PAGE_LOADERS.compare);
const ChatPage = lazy(PAGE_LOADERS.chat);
const NewsPage = lazy(PAGE_LOADERS.news);
const NotFoundPage = lazy(PAGE_LOADERS.notFound);
const AdminLayout = lazy(PAGE_LOADERS.adminLayout);
const AdminDashboardPage = lazy(PAGE_LOADERS.adminDashboard);
const AdminUsersPage = lazy(PAGE_LOADERS.adminUsers);
const AdminScholarshipsPage = lazy(PAGE_LOADERS.adminScholarships);

function AdminRoute({ children }) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isAdmin = useSelector(selectIsAdmin);
  const isLoading = useSelector(selectAuthLoading);
  const location = useLocation();

  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to={buildLoginPath(location.pathname, location.search, location.hash)} replace />;
  if (!isAdmin) return <Navigate to={ROUTES.home} replace />;

  return children;
}

// Khung chung cho toàn bộ route người dùng: ở '/' thì kiểm tra khách (Landing) hay đã đăng nhập (UserLayout).
// Gộp vào một layout route duy nhất để khi chuyển qua lại giữa '/' và /dashboard, /saved, /recommend…
// React giữ nguyên UserLayout/UserHeader/MobileTabBar (không unmount gây khựng), chỉ nội dung trồi lên.
function AppShell() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isAuthLoading = useSelector(selectAuthLoading);
  const { pathname, search } = useLocation();

  if (pathname === ROUTES.home) {
    const view = resolveRootView({ isAuthenticated, isAuthLoading, search });
    if (view === 'loader') return <PageLoader />;
    if (view === 'redirect') return <Navigate to={{ pathname: ROUTES.scholarships, search }} replace />;
    if (view === 'landing') {
      return (
        <ErrorBoundary resetKey={ROUTES.home}>
          <LandingPage />
        </ErrorBoundary>
      );
    }
  }

  return <UserLayout />;
}

const guard = (page) => <ProtectedRoute>{page}</ProtectedRoute>;

export default function App() {
  useSessionBootstrap();
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Trang xác thực & Landing Page đứng riêng, không dùng khung sidebar/header của ứng dụng */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgotPassword" element={<ForgotPasswordPage />} />
        <Route path="/resetPassword" element={<ResetPasswordPage />} />
        <Route path="/verifyEmail" element={<VerifyEmailPage />} />
        <Route
          path={ROUTES.landing}
          element={
            <ErrorBoundary resetKey={ROUTES.landing}>
              <LandingPage />
            </ErrorBoundary>
          }
        />

        <Route path={ROUTES.home} element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="scholarships" element={<HomePage />} />
          <Route path="scholarships/:slug" element={<ScholarshipDetailPage />} />
          <Route path="saved" element={guard(<SavedPage />)} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="news" element={<NewsPage />} />
          <Route path="profile" element={guard(<ProfilePage />)} />
          <Route path="dashboard" element={guard(<DashboardPage />)} />
          <Route path="applications" element={guard(<ApplicationsPage />)} />
          <Route path="applications/:id" element={guard(<ApplicationDetailPage />)} />
          <Route path="deadlines" element={guard(<DeadlinesPage />)} />
          <Route path="recommend" element={guard(<RecommendPage />)} />
          <Route path="chat" element={guard(<ChatPage />)} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="scholarships" element={<AdminScholarshipsPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
