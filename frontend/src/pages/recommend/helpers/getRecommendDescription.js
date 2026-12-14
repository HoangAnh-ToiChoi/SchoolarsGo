/** Tạo dòng mô tả đầu trang Gợi ý cho bạn theo trạng thái hiển thị (R1). */
export function getRecommendDescription(status, count = 0) {
  if (status === 'loading') return 'Đang phân tích hồ sơ và tìm học bổng phù hợp…';
  if (status === 'offline') return 'Đang chờ kết nối mạng để tải danh sách gợi ý…';
  if (status === 'data') return `Tìm thấy ${count} học bổng phù hợp với hồ sơ của bạn`;
  return 'Gợi ý học bổng dựa trên điều kiện và mục tiêu du học của bạn';
}
