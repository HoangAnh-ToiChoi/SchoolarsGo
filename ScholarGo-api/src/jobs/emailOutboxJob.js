import emailOutboxService from '~/services/emailOutbox.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

/** Gửi một lô mail trong hàng đợi. Chỉ ghi log khi có lỗi: chạy mỗi phút nên không ghi log thường. */
async function runEmailOutbox() {
  try {
    const { failed } = await emailOutboxService.processBatch();
    if (failed > 0) console.warn(`[Outbox] ${failed} mail lỗi quá số lần thử, xem Nhật ký gửi ở trang admin`);
  } catch (e) {
    console.error('[Outbox] Lỗi khi gửi hàng đợi mail:', e.message);
  }
}

function startEmailOutboxJob() {
  // Mỗi phút: mail "gửi ngay" tới hộp thư trong khoảng một phút, mail lỗi được thử lại theo lịch backoff
  scheduleVn('* * * * *', runEmailOutbox);
}

export { startEmailOutboxJob, runEmailOutbox };
