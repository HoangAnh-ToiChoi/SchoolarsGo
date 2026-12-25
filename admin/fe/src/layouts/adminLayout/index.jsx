import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import ErrorBoundary from '~/components/errorBoundary';
import PageLoader from '~/components/pageLoader';
import Sidebar from '~/layouts/adminLayout/components/sidebar';
import Topbar from '~/layouts/adminLayout/components/topbar';

export default function AdminLayout() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="mx-auto w-full min-w-0 max-w-app flex-1 p-4 sm:p-6 lg:p-8">
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<PageLoader />}>
              <div key={pathname} className="min-w-0 motion-safe:animate-page-in"><Outlet /></div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
