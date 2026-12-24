// Trang Thông báo của admin: nhật ký gửi mail (bảng email_outbox) và hiệu quả từng mức (migration 033 của ScholarGo-api)

// Phải trùng OUTBOX_STATUS của ScholarGo-api/src/constants/notificationMail.js
const OUTBOX_STATUSES = Object.freeze(['pending', 'sending', 'sent', 'failed']);
// Thống kê hiệu quả tính trong 30 ngày gần nhất
const NOTIFICATION_STATS_DAYS = 30;
// Lỗi gửi mail hiện ở bảng cắt ngắn, bản đủ vẫn nằm trong DB
const OUTBOX_ERROR_PREVIEW = 200;

export { OUTBOX_STATUSES, NOTIFICATION_STATS_DAYS, OUTBOX_ERROR_PREVIEW };
