import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import UserHeader from '~/layouts/userLayout/components/userHeader';
import UserSidebar from '~/layouts/userLayout/components/userSidebar';
import ErrorBoundary from '~/components/common/errorBoundary';
import ComparisonBar from '~/components/common/ComparisonBar';
import PageLoader from '~/components/common/pageLoader';
import { prefetchPages } from '~/pageLoaders';

// Nút chat là thứ duy nhất của layout dùng framer-motion: tải lười để thư viện này ra khỏi chunk vào trang đầu
const ChatFAB = lazy(() => import('~/components/common/ChatFAB'));

// Khung chung: header trên cùng, sidebar trái (từ lg), nội dung phải. Lề nội dung 16 → 24 → 32px theo màn hình
// Suspense đặt quanh nội dung (không bọc cả layout) để header và sidebar không bị gỡ ra khi trang đang tải.
export default function UserLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    prefetchPages();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg">
      <UserHeader />
      <div className="flex flex-1">
        <UserSidebar />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <ComparisonBar />
      <Suspense fallback={null}>
        <ChatFAB />
      </Suspense>
    </div>
  );
}
