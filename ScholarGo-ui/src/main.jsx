import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import * as Sentry from '@sentry/react';
import { Provider } from 'react-redux';

import App from '~/App';
import { loadEntryPages } from '~/pageLoaders';
import { store } from '~/store';
import { loggedIn } from '~/store/slices/authSlice';
import '~/index.css';
import { color } from '~/utils/palette';
import { scrubBreadcrumb, scrubSentryEvent } from '~/utils/sentry';

// Bản demo: đăng nhập sẵn bằng tài khoản minh họa để xem được menu tài khoản.
// Phải xong trước khi render, nếu không trang cần đăng nhập sẽ chuyển sang /login
async function loginDemoUser() {
  if (store.getState().auth.isAuthenticated) return;
  const { DEMO_USER } = await import('~/utils/demo/demoData');
  store.dispatch(loggedIn(DEMO_USER));
}

// Chế độ tối chưa làm: giao diện luôn sáng
document.documentElement.dataset.theme = store.getState().ui.theme;

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    tracesSampleRate: import.meta.env.PROD ? 0.2 : 1.0,
    integrations: [Sentry.browserTracingIntegration()],
    beforeSend: scrubSentryEvent,
    beforeSendTransaction: scrubSentryEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

function renderApp() {
  const rootOptions = import.meta.env.VITE_SENTRY_DSN
    ? {
        onUncaughtError: Sentry.reactErrorHandler(),
        onCaughtError: Sentry.reactErrorHandler(),
      }
    : undefined;

  createRoot(document.getElementById('root'), rootOptions).render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        {/* React Router 7 chuyển trang trong startTransition (mặc định): trang mới chưa tải xong thì
            vẫn giữ trang cũ trên màn hình thay vì nháy vòng xoay */}
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <App />
          <Toaster
            position="bottom-center"
            containerStyle={{ bottom: 32 }}
            toastOptions={{
              duration: 3000,
              style: {
                background: color('neutral', { alpha: 0.95 }),
                color: color('surface'),
                borderRadius: '9999px',
                padding: '10px 20px',
                fontSize: '0.875rem',
                fontWeight: '500',
                boxShadow: '0 4px 24px rgba(0,0,0,0.18)',
                backdropFilter: 'blur(8px)',
                maxWidth: '360px',
              },
              success: {
                iconTheme: { primary: color('success', { mix: 75 }), secondary: color('surface') },
              },
              error: {
                iconTheme: { primary: color('danger', { mix: 75 }), secondary: color('surface') },
              },
            }}
          />
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  );
}

if (import.meta.env.VITE_DEMO_MODE === 'true') {
  Promise.allSettled([loginDemoUser(), loadEntryPages()]).then(renderApp);
} else {
  loadEntryPages().then(renderApp);
}
