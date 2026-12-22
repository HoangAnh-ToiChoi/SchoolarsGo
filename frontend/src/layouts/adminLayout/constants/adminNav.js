import { AcademicCapIcon, Squares2X2Icon, UsersIcon } from '@heroicons/react/24/outline';

import { ROUTES } from '~/utils/routes';

// Các mục điều hướng của trang admin — dùng chung cho sidebar tối (desktop) và thanh dưới (mobile)
export const ADMIN_NAV = [
  { to: ROUTES.admin.dashboard, label: 'Tổng quan', icon: Squares2X2Icon, end: true },
  { to: ROUTES.admin.users, label: 'Người dùng', icon: UsersIcon },
  { to: ROUTES.admin.scholarships, label: 'Học bổng', icon: AcademicCapIcon },
];
