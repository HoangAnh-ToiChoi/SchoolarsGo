import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import AdminSidebar from '~/layouts/adminLayout/components/adminSidebar';
import AdminMobileNav from '~/layouts/adminLayout/components/adminMobileNav';
import BrandWordmark from '~/components/common/brandWordmark';
import PageLoader from '~/components/common/pageLoader';
import ErrorBoundary from '~/components/common/errorBoundary';
import { selectUser } from '~/store/slices/authSlice';

// Khung trang quản trị UI 2.0 (Khuôn D): sidebar trái tối 240px, nền nội dung sáng #F5F5F7, topbar gọn
export default function AdminLayout() {
  const { pathname } = useLocation();
  const user = useSelector(selectUser);
  const initial = (user?.full_name || user?.email || 'A').trim().charAt(0).toUpperCase();

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      <AdminSidebar />
      <AdminMobileNav />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-header items-center justify-between gap-4 border-b border-line bg-surface px-4 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="lg:hidden">
              <BrandWordmark className="text-lg" />
            </span>
            <span className="hidden text-ui font-medium text-fg-muted lg:inline">
              Quản trị hệ thống · nhóm TAN
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden truncate text-ui text-fg-muted sm:inline">
              {user?.email || 'admin@scholarsgo'}
            </span>
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-heading text-ui font-bold text-white"
            >
              {initial}
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 pb-24 lg:pb-10">
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<PageLoader />}>
              <div key={pathname} className="motion-safe:animate-page-in">
                <Outlet />
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
