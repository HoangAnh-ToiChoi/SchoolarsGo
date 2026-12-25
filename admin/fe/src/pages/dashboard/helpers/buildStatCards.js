import { formatNumber } from '~/utils/format';

const weekNote = (count, noun) => (count > 0 ? `+${formatNumber(count)} ${noun} tuần này` : `Chưa có ${noun} mới tuần này`);

// Bốn ô số đầu trang Tổng quan, từ GET /api/stats/summary
export function buildStatCards(summary) {
  return [
    { label: 'Người dùng', value: summary.total_users, note: weekNote(summary.new_users_this_week, 'người') },
    { label: 'Học bổng còn hạn', value: summary.open_scholarships, note: `Trên ${formatNumber(summary.total_scholarships)} học bổng đang hiện` },
    { label: 'Đơn ứng tuyển', value: summary.total_applications, note: weekNote(summary.new_applications_this_week, 'đơn') },
    { label: 'Đang đăng nhập', value: summary.signed_in_users, note: `${formatNumber(summary.active_sessions)} phiên trên các thiết bị` },
  ];
}
