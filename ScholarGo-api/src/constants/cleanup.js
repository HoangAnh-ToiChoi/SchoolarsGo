// Dọn dữ liệu cũ mỗi đêm (services/cleanup/cleanup.service.js)

// Mail đã gửi hoặc đã bỏ hẳn: dài hơn cửa sổ thống kê 30 ngày của trang admin
const MAIL_KEEP_DAYS = 90;
// Chuông chỉ hiện 30 ngày, điểm "Không quan tâm" cũng chỉ đọc 30 ngày
const NOTIFICATION_KEEP_DAYS = 90;
// Tính từ lúc link xác minh gần nhất hết hạn: người xin gửi lại link thì được tính lại từ đầu
const UNVERIFIED_KEEP_DAYS = 30;

export { MAIL_KEEP_DAYS, NOTIFICATION_KEEP_DAYS, UNVERIFIED_KEEP_DAYS };
