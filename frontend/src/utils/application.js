// Trạng thái đơn ứng tuyển — dùng ở danh sách đơn, tổng quan và trang chi tiết đơn.

// Nhãn + màu chip theo UI 2.0:
// Nháp = xám sương (neutral) · Đang xét duyệt = hồng chữ đỏ (brand) · Đã nộp = mực chữ trắng (secondary)
// Phỏng vấn / Được nhận = xanh lá (open) · Từ chối = đỏ cảnh báo (urgent).
export const STATUS_META = {
  draft: { label: 'Nháp', variant: 'neutral' },
  submitted: { label: 'Đã nộp', variant: 'secondary' },
  under_review: { label: 'Đang xét duyệt', variant: 'brand' },
  interview: { label: 'Phỏng vấn', variant: 'open' },
  accepted: { label: 'Được nhận', variant: 'open' },
  rejected: { label: 'Từ chối', variant: 'urgent' },
  withdrawn: { label: 'Đã rút', variant: 'neutral' },
};

// Đơn còn nháp hoặc đã kết thúc không thành mới được xóa (giống backend)
export const DELETABLE_STATUSES = ['draft', 'rejected', 'withdrawn'];

export function getChecklistProgress(checklist) {
  const items = Array.isArray(checklist) ? checklist : [];
  return { done: items.filter((item) => item.done).length, total: items.length };
}
