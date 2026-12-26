import { Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import ErrorBoundary from '~/components/common/errorBoundary';
import ProtectedRoute from '~/components/common/ProtectedRoute';
import PageLoader from '~/components/common/pageLoader';
import { selectAuthLoading, selectIsAuthenticated } from '~/store/slices/authSlice';
import { lazyPage } from '~/pageLoaders';
import { useSessionBootstrap } from '~/hooks/useAuth';
import { resolveRootView } from '~/pages/landing/helpers';
import { ROUTES } from '~/utils/routes';

// Mỗi trang là một thư mục pages/<tên>/index.jsx, tải lười để giảm dung lượng lần đầu (hàm tải ở pageLoaders.js)
// Khung người dùng cũng tải lười: khách mở landing không phải tải header, chuông, bộ lọc
const UserLayout = lazyPage('userLayout');
const HomePage = lazyPage('home');
const LandingPage = lazyPage('landing');
const ScholarshipDetailPage = lazyPage('scholarshipDetail');
const LoginPage = lazyPage('login');
const RegisterPage = lazyPage('register');
const ForgotPasswordPage = lazyPage('forgotPassword');
const ResetPasswordPage = lazyPage('resetPassword');
const VerifyEmailPage = lazyPage('verifyEmail');
const ApplicationsPage = lazyPage('applications');
const ApplicationDetailPage = lazyPage('applicationDetail');
const SavedPage = lazyPage('saved');
const DashboardPage = lazyPage('dashboard');
const ProfilePage = lazyPage('profile');
const DeadlinesPage = lazyPage('deadlines');
const RecommendPage = lazyPage('recommend');
const ComparePage = lazyPage('compare');
const ChatPage = lazyPage('chat');
const NewsPage = lazyPage('news');
const NotFoundPage = lazyPage('notFound');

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
      </Routes>
    </Suspense>
  );
}
