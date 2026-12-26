import { lazy } from 'react';

// Hàm tải từng trang (mỗi trang là một file JS riêng khi build).
// Dùng chung cho React.lazy trong App.jsx và cho việc tải trước ở layout,
// nên Vite chỉ tạo một file cho mỗi trang dù được gọi ở hai nơi.
export const PAGE_LOADERS = {
  userLayout: () => import('~/layouts/userLayout'),
  home: () => import('~/pages/home'),
  landing: () => import('~/pages/landing'),
  scholarshipDetail: () => import('~/pages/scholarshipDetail'),
  login: () => import('~/pages/login'),
  register: () => import('~/pages/register'),
  forgotPassword: () => import('~/pages/forgotPassword'),
  resetPassword: () => import('~/pages/resetPassword'),
  verifyEmail: () => import('~/pages/verifyEmail'),
  applications: () => import('~/pages/applications'),
  applicationDetail: () => import('~/pages/applicationDetail'),
  saved: () => import('~/pages/saved'),
  dashboard: () => import('~/pages/dashboard'),
  profile: () => import('~/pages/profile'),
  deadlines: () => import('~/pages/deadlines'),
  recommend: () => import('~/pages/recommend'),
  compare: () => import('~/pages/compare'),
  chat: () => import('~/pages/chat'),
  news: () => import('~/pages/news'),
  notFound: () => import('~/pages/notFound'),
};

// Trang cần cho lần mở đầu, theo nhóm mà script trong index.html đã chọn (preloadPlugin ở vite.config.js)
const ENTRY_PAGES = { landing: ['landing'], home: ['userLayout', 'home'], app: ['userLayout'] };
const loadedPages = new Map();

/**
 * Tải xong trang đầu rồi mới render. Để React tự chờ thì nó hiện vòng xoay và giữ ít nhất 300ms
 * kể cả khi trang đã về. Tải lỗi thì bỏ qua: React.lazy thử lại và ErrorBoundary lo phần báo lỗi.
 */
export async function loadEntryPages() {
  const names = ENTRY_PAGES[document.documentElement.dataset.entry] ?? [];
  await Promise.allSettled(names.map((name) => PAGE_LOADERS[name]().then((page) => loadedPages.set(name, page))));
}

/** React.lazy, nhưng trang đã tải ở loadEntryPages thì trả ngay trong lần render đầu, không qua Suspense. */
export function lazyPage(name) {
  return lazy(() => {
    const page = loadedPages.get(name);
    return page ? { then: (resolve) => resolve(page) } : PAGE_LOADERS[name]();
  });
}

// Các trang người dùng hay mở, đều nhẹ (2–20KB). Không gồm dashboard (kéo theo framer-motion):
// trang này tải khi bấm vào.
const PREFETCH_PAGES = ['scholarshipDetail', 'saved', 'applications', 'applicationDetail', 'deadlines', 'recommend', 'compare', 'news', 'profile', 'chat'];

// Tải trước khi trình duyệt rảnh, để lúc bấm chuyển trang là có ngay, không phải chờ tải file
export function prefetchPages() {
  const run = () => PREFETCH_PAGES.forEach((name) => PAGE_LOADERS[name]().catch(() => {}));
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1500);
}
