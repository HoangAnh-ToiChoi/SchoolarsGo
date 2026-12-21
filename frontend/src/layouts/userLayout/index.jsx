import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import UserHeader from '~/layouts/userLayout/components/userHeader';
import MobileTabBar from '~/layouts/userLayout/components/mobileTabBar';
import ErrorBoundary from '~/components/common/errorBoundary';
import ComparisonBar from '~/components/common/ComparisonBar';
import PageLoader from '~/components/common/pageLoader';
import { prefetchPages } from '~/pageLoaders';

// Nút chat là thứ duy nhất của layout dùng framer-motion: tải lười để thư viện này ra khỏi chunk vào trang đầu
const ChatFAB = lazy(() => import('~/components/common/ChatFAB'));

// Khung chung UI 2.0 (Khuôn B và C): không sidebar trái; Header 2 tầng phía trên, nội dung max-w-app ở giữa,
// thanh 5 tab cố định ở đáy trên điện thoại (< md). Suspense bọc quanh <Outlet /> để giữ nguyên header/tabbar khi đổi trang.
export default function UserLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    prefetchPages();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg">
      <UserHeader />
      <main className="mx-auto w-full min-w-0 max-w-app flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10">
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <ComparisonBar />
      <MobileTabBar />
      <div className="hidden md:block">
        <Suspense fallback={null}>
          <ChatFAB />
        </Suspense>
      </div>
    </div>
  );
}
