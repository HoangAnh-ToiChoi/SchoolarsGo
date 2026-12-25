// 4 ô số trên trang Tổng quan UI 2.0; ô "Sắp tới hạn (7 ngày)" dùng nền mực #1D1D1F chữ trắng.
export const METRICS = [
  { id: 'saved', label: 'Học bổng đã lưu', key: 'savedCount', note: 'Theo dõi và nhận nhắc hạn', dark: false },
  { id: 'apps', label: 'Đơn ứng tuyển', key: 'totalApps', note: 'Tổng số đơn đang quản lý', dark: false },
  { id: 'urgent', label: 'Sắp tới hạn (7 ngày)', key: 'urgentWeekCount', note: 'Cần ưu tiên hoàn thiện sớm', dark: true },
  { id: 'profile', label: 'Hồ sơ hoàn thành', key: 'completion', note: 'Càng đủ, gợi ý càng chính xác', dark: false },
];
