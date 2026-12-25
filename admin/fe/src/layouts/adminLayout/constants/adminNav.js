import {
  AcademicCapIcon, ArrowDownTrayIcon, BellIcon, ClipboardDocumentListIcon, ComputerDesktopIcon, DocumentTextIcon,
  Squares2X2Icon, UsersIcon,
} from '@heroicons/react/24/outline';

import { ROUTES } from '~/utils/routes';

// Một danh sách cho cả sidebar (màn rộng) và ngăn kéo (điện thoại)
export const ADMIN_NAV = [
  { group: 'Theo dõi', items: [{ to: ROUTES.dashboard, label: 'Tổng quan', icon: Squares2X2Icon }] },
  {
    group: 'Quản lý',
    items: [
      { to: ROUTES.users, label: 'Người dùng', icon: UsersIcon },
      { to: ROUTES.scholarships, label: 'Học bổng', icon: AcademicCapIcon },
      { to: ROUTES.applications, label: 'Đơn ứng tuyển', icon: DocumentTextIcon },
    ],
  },
  {
    group: 'Hệ thống',
    items: [
      { to: ROUTES.ingestion, label: 'Kéo học bổng', icon: ArrowDownTrayIcon },
      { to: ROUTES.notifications, label: 'Thông báo', icon: BellIcon },
      { to: ROUTES.sessions, label: 'Phiên đăng nhập', icon: ComputerDesktopIcon },
      { to: ROUTES.auditLogs, label: 'Nhật ký', icon: ClipboardDocumentListIcon },
    ],
  },
];
