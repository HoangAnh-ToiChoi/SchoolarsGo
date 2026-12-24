// Hàng đợi mail (bảng email_outbox, migration 033; services/emailOutbox.service.js)

const OUTBOX_STATUS = Object.freeze({ PENDING: 'pending', SENDING: 'sending', SENT: 'sent', FAILED: 'failed' });
const OUTBOX_KIND = Object.freeze({ INSTANT: 'instant', DIGEST: 'digest' });
// Số mail lấy ra gửi mỗi lượt worker (mỗi phút): Brevo free ~300 mail/ngày nên lô nhỏ là đủ
const OUTBOX_BATCH = 20;
// Số mail gửi cùng lúc trong một lượt
const OUTBOX_SEND_CONCURRENCY = 5;
// Thử tối đa 5 lần; lần thứ n lỗi thì chờ OUTBOX_BACKOFF_MINUTES[n-1] phút rồi thử lại
const OUTBOX_MAX_ATTEMPTS = 5;
const OUTBOX_BACKOFF_MINUTES = Object.freeze([1, 5, 30, 120]);
// Lỗi lưu vào last_error cắt ngắn để không phình bảng
const OUTBOX_ERROR_MAX = 500;
const OUTBOX_SKIP = Object.freeze({ MAIL_OFF: 'mail_off' });

export {
  OUTBOX_STATUS, OUTBOX_KIND, OUTBOX_BATCH, OUTBOX_SEND_CONCURRENCY, OUTBOX_MAX_ATTEMPTS, OUTBOX_BACKOFF_MINUTES,
  OUTBOX_ERROR_MAX, OUTBOX_SKIP,
};
