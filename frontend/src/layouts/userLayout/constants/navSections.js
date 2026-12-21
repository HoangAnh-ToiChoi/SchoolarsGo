import {
  ChatBubbleLeftRightIcon,
  DocumentTextIcon,
  MagnifyingGlassIcon,
  Squares2X2Icon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';

import { ROUTES } from '~/utils/routes';

// Dải 8 tab ngang trên Header app (desktop md+). Thông báo nằm ở chuông trên header.
export const APP_NAV_TABS = [
  { id: 'explore', to: ROUTES.home, label: 'Khám phá' },
  { id: 'dashboard', to: ROUTES.dashboard, label: 'Tổng quan' },
  { id: 'recommend', to: ROUTES.recommend, label: 'Gợi ý cho tôi' },
  { id: 'saved', to: ROUTES.saved, label: 'Đã lưu' },
  { id: 'applications', to: ROUTES.applications, label: 'Đơn ứng tuyển' },
  { id: 'deadlines', to: ROUTES.deadlines, label: 'Lịch hạn nộp' },
  { id: 'chat', to: ROUTES.chat, label: 'Hỏi AI' },
  { id: 'news', to: ROUTES.news, label: 'Tin tức' },
];

// Thanh 5 tab cố định ở đáy trên điện thoại (< md).
// Các màn còn lại (Đã lưu, Lịch hạn nộp, Gợi ý cho tôi, Tin tức) mở từ mục Hồ sơ.
export const MOBILE_TAB_ITEMS = [
  { id: 'dashboard', to: ROUTES.dashboard, label: 'Tổng quan', icon: Squares2X2Icon },
  { id: 'explore', to: ROUTES.home, label: 'Khám phá', icon: MagnifyingGlassIcon },
  { id: 'applications', to: ROUTES.applications, label: 'Đơn', icon: DocumentTextIcon },
  { id: 'chat', to: ROUTES.chat, label: 'Hỏi AI', icon: ChatBubbleLeftRightIcon },
  { id: 'profile', to: ROUTES.profile, label: 'Hồ sơ', icon: UserCircleIcon },
];
