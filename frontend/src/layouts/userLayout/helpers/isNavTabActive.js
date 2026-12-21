import { ROUTES } from '~/utils/routes';

const [PROFILE_PATH, PROFILE_QUERY] = ROUTES.profile.split('?');

function isProfileLocation(pathname, search) {
  if (PROFILE_QUERY) {
    const params = new URLSearchParams(search);
    if (pathname === PROFILE_PATH && params.get('tab') === 'profile') return true;
  }
  return PROFILE_PATH !== ROUTES.dashboard && (pathname === PROFILE_PATH || pathname.startsWith(`${PROFILE_PATH}/`));
}

// Xác định đích đến cho từng tab điều hướng: khách ở tab "Khám phá" đi sang /scholarships để không quay lại landing.
export function resolveNavPath(item, isAuthenticated) {
  if (item.id === 'explore' && !isAuthenticated) return ROUTES.scholarships;
  return item.to;
}

// Xác định tab nào đang kích hoạt theo URL hiện tại (dùng chung cho AppHeader và MobileTabBar).
export function isNavTabActive(tabId, { pathname = '', search = '' } = {}) {
  switch (tabId) {
    case 'explore':
      return pathname === ROUTES.home || pathname === ROUTES.scholarships || pathname.startsWith(`${ROUTES.scholarships}/`);
    case 'dashboard':
      return pathname === ROUTES.dashboard && !isProfileLocation(pathname, search);
    case 'profile':
      return isProfileLocation(pathname, search);
    case 'applications':
      return pathname === ROUTES.applications || pathname.startsWith(`${ROUTES.applications}/`);
    case 'saved':
      return pathname === ROUTES.saved;
    case 'deadlines':
      return pathname === ROUTES.deadlines;
    case 'recommend':
      return pathname === ROUTES.recommend;
    case 'chat':
      return pathname === ROUTES.chat;
    case 'news':
      return pathname === ROUTES.news || pathname.startsWith(`${ROUTES.news}/`);
    default:
      return false;
  }
}
