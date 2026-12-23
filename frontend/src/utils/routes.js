/**
 * ScholarsGo Route Definitions
 * Centralized mapping for all application routes (R6 compliant)
 */

// Neo của mục "Theo dõi học bổng" trong trang hồ sơ
export const ALERTS_ANCHOR = 'scholarshipAlerts';

export const ROUTES = Object.freeze({
  home: '/',
  landing: '/welcome',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgotPassword',
  resetPassword: '/resetPassword',
  verifyEmail: '/verifyEmail',
  saved: '/saved',
  compare: '/compare',
  news: '/news',
  dashboard: '/dashboard',
  profile: '/dashboard?tab=profile',
  scholarshipAlerts: `/dashboard?tab=profile#${ALERTS_ANCHOR}`,
  applications: '/applications',
  applicationDetail: (id) => (id ? `/applications/${id}` : '/applications'),
  deadlines: '/deadlines',
  recommend: '/recommend',
  chat: '/chat',
  // Hội thoại mới gắn một học bổng ("Hỏi về học bổng này" ở trang chi tiết); id là UUID
  chatAboutScholarship: (scholarshipId) => `/chat?scholarshipId=${encodeURIComponent(scholarshipId)}`,
  scholarships: '/scholarships',
  scholarshipDetail: (itemOrSlug) => {
    if (!itemOrSlug) return '/scholarships';
    const key = typeof itemOrSlug === 'object' ? itemOrSlug.slug || itemOrSlug.id : itemOrSlug;
    return key ? `/scholarships/${encodeURIComponent(key)}` : '/scholarships';
  },
  admin: Object.freeze({
    dashboard: '/admin',
    users: '/admin/users',
    scholarships: '/admin/scholarships',
  }),
});
