// Danh sách nước ai cũng như nhau và ít đổi: trình duyệt giữ 1 giờ, F5 không hỏi lại server
const COUNTRIES_CACHE_CONTROL = 'public, max-age=3600';

// Banner trang Khám phá đếm học bổng đã lưu còn từ 0 đến 7 ngày
const EXPIRING_SAVED_DAYS = 7;

export { COUNTRIES_CACHE_CONTROL, EXPIRING_SAVED_DAYS };
