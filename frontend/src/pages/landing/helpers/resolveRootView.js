// Quyết định màn hình hiển thị tại route gốc '/':
// - Đang xác thực phiên (có scholarsgo.session) → chờ tải để không nháy Landing Page với người đã đăng nhập
// - Đã đăng nhập → vào thẳng khung ứng dụng (UserLayout + HomePage)
// - Khách mở link tìm kiếm cũ (/?search=…) → chuyển sang /scholarships giữ nguyên query
// - Khách mở '/' bình thường → hiện Landing Page độc lập
export function resolveRootView({ isAuthenticated, isAuthLoading, search }) {
  if (isAuthLoading) return 'loader';
  if (isAuthenticated) return 'app';

  const hasQuery = typeof search === 'string' && new URLSearchParams(search).toString().length > 0;
  if (hasQuery) return 'redirect';

  return 'landing';
}
