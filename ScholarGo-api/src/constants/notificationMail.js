// Mail thông báo và hàng đợi email_outbox (services/notification/mail.service.js, migration 033 + 034)

// Loại mail theo luồng: nhắc hạn · học bổng mới Chủ nhật (mức 1 + 2) · mời quay lại (mức 3)
const MAIL_KIND = Object.freeze({ DEADLINE: 'deadline', NEW_MATCH: 'new_match', COMEBACK: 'comeback' });

// Tiêu đề mail cố định theo loại (chủ dự án quy định); số lượng và hạn nộp ghi trong nội dung
const MAIL_SUBJECT = Object.freeze({
  [MAIL_KIND.NEW_MATCH]: 'Học bổng mới',
  [MAIL_KIND.DEADLINE]: 'Học bổng sắp tới hạn',
  [MAIL_KIND.COMEBACK]: 'Học bổng bạn có thể quan tâm',
});

// Mail từ nút mô phỏng ở trang admin: nhãn đứng trước tiêu đề để phân biệt với mail chạy theo lịch thật
const TEST_MAIL_PREFIX = '[Test] ';

// Nhắc hạn kiểm tra lúc 2:00 sáng nhưng mail hẹn tới giờ này (giờ VN) mới gửi, không gửi giữa đêm
const DEADLINE_MAIL_TIME = '08:00:00+07:00';

const OUTBOX_STATUS = Object.freeze({ PENDING: 'pending', SENDING: 'sending', SENT: 'sent', FAILED: 'failed' });
// Số mail lấy ra gửi mỗi lượt worker (mỗi phút): Brevo free ~300 mail/ngày nên lô nhỏ là đủ
const OUTBOX_BATCH = 20;
// Lượt gọi từ GitHub Actions gửi tối đa bấy nhiêu lô (300 mail, bằng hạn mức một ngày của Brevo free)
const OUTBOX_DRAIN_MAX_BATCHES = 15;
// Số mail gửi cùng lúc trong một lượt
const OUTBOX_SEND_CONCURRENCY = 5;
// Thử tối đa 5 lần; lần thứ n lỗi thì chờ OUTBOX_BACKOFF_MINUTES[n-1] phút rồi thử lại
const OUTBOX_MAX_ATTEMPTS = 5;
const OUTBOX_BACKOFF_MINUTES = Object.freeze([1, 5, 30, 120]);
// Lỗi lưu vào last_error cắt ngắn để không phình bảng
const OUTBOX_ERROR_MAX = 500;
const OUTBOX_SKIP = Object.freeze({ MAIL_OFF: 'mail_off' });

export {
  MAIL_KIND, MAIL_SUBJECT, TEST_MAIL_PREFIX, DEADLINE_MAIL_TIME, OUTBOX_STATUS, OUTBOX_BATCH, OUTBOX_DRAIN_MAX_BATCHES, OUTBOX_SEND_CONCURRENCY,
  OUTBOX_MAX_ATTEMPTS, OUTBOX_BACKOFF_MINUTES, OUTBOX_ERROR_MAX, OUTBOX_SKIP,
};
