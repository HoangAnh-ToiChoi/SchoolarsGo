import { ROUTES } from '~/utils/routes';

export const LANDING_ANCHORS = [
  { href: '#tinh-nang', label: 'Tính năng' },
  { href: '#cach-hoat-dong', label: 'Cách hoạt động' },
  { href: '#hoc-bong', label: 'Học bổng đang mở' },
  { href: '#cau-hoi', label: 'Câu hỏi thường gặp' },
];

export const FOOTER_PRODUCT_LINKS = [
  { to: ROUTES.scholarships, label: 'Khám phá học bổng' },
  { to: ROUTES.recommend, label: 'Gợi ý bằng AI' },
  { to: ROUTES.compare, label: 'So sánh học bổng' },
  { to: ROUTES.deadlines, label: 'Lịch deadline' },
];

export const FOOTER_ACCOUNT_LINKS = [
  { to: ROUTES.register, label: 'Tạo tài khoản miễn phí' },
  { to: ROUTES.login, label: 'Đăng nhập' },
  { to: ROUTES.profile, label: 'Hồ sơ học thuật & CV' },
  { to: ROUTES.applications, label: 'Quản lý đơn ứng tuyển' },
];
