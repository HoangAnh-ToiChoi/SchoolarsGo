import { isMailConfigured, sendMail } from '~/configs/email.js';
import {
  OUTBOX_BACKOFF_MINUTES, OUTBOX_BATCH, OUTBOX_ERROR_MAX, OUTBOX_MAX_ATTEMPTS, OUTBOX_SEND_CONCURRENCY, OUTBOX_SKIP, OUTBOX_STATUS,
} from '~/constants/emailOutbox.js';
import { chunk } from '~/utils/chunk.js';
import { createSingleFlight } from '~/utils/singleFlight.js';
import emailOutboxModel from '~/models/emailOutbox.model.js';

const MINUTE_MS = 60 * 1000;

/**
 * Hàng đợi mail (outbox pattern): nơi tạo mail chỉ ghi vào email_outbox, worker mỗi phút lấy ra gửi.
 * Gửi lỗi thì thử lại sau 1 / 5 / 30 / 120 phút, quá OUTBOX_MAX_ATTEMPTS lần thì đánh dấu failed.
 * Server tắt giữa chừng: dòng kẹt ở 'sending' quá 10 phút được lấy lại (hàm claim_email_outbox, migration 033).
 */
class EmailOutboxService {
  #flight = createSingleFlight();

  /** Xếp mail vào hàng; trùng dedupe_key thì bỏ qua. Trả số mail mới xếp. */
  async enqueue(mails) {
    const queued = await emailOutboxModel.enqueue(mails);
    return queued.length;
  }

  /** Gửi một lô mail đến hạn. Trong một tiến trình, lần gọi chồng dùng chung lượt đang chạy. */
  async processBatch({ limit = OUTBOX_BATCH, now = new Date() } = {}) {
    return this.#flight.run('outbox', () => this.#process(limit, now));
  }

  // Chưa cấu hình mail: giữ nguyên hàng đợi, cấu hình xong lượt sau gửi đủ
  async #process(limit, now) {
    if (!isMailConfigured()) return { claimed: 0, sent: 0, retried: 0, failed: 0, skipped: OUTBOX_SKIP.MAIL_OFF };

    const claimed = await emailOutboxModel.claim(limit);
    const outcomes = [];
    // await trong vòng lặp có chủ ý: giới hạn số request gửi mail cùng lúc
    for (const group of chunk(claimed, OUTBOX_SEND_CONCURRENCY)) {
      const results = await Promise.all(group.map(mail => this.#deliver(mail, now)));
      outcomes.push(...results);
    }

    return { claimed: claimed.length, ...this.#count(outcomes), skipped: null };
  }

  // try/catch có chủ ý: một mail lỗi (hộp thư sai, Brevo từ chối) không chặn mail khác; không ghi địa chỉ ra log
  async #deliver(mail, now) {
    try {
      const headers = mail.headers ?? undefined;
      await sendMail({ to: mail.to_email, subject: mail.subject, html: mail.html, text: mail.body_text, headers });
      await emailOutboxModel.markSent(mail.id, now.toISOString());
      return OUTBOX_STATUS.SENT;
    } catch (err) {
      return this.#fail(mail, err, now);
    }
  }

  // attempts đã được claim cộng 1: lần thử thứ n lỗi thì chờ OUTBOX_BACKOFF_MINUTES[n-1]
  async #fail(mail, err, now) {
    const gaveUp = mail.attempts >= OUTBOX_MAX_ATTEMPTS;
    const status = gaveUp ? OUTBOX_STATUS.FAILED : OUTBOX_STATUS.PENDING;
    const nextAttemptAt = new Date(now.getTime() + this.#backoffMinutes(mail.attempts) * MINUTE_MS).toISOString();
    const lastError = String(err.message ?? err).slice(0, OUTBOX_ERROR_MAX);

    await emailOutboxModel.markFailed(mail.id, { status, nextAttemptAt, lastError });
    return gaveUp ? OUTBOX_STATUS.FAILED : OUTBOX_STATUS.PENDING;
  }

  #backoffMinutes(attempts) {
    const index = Math.min(Math.max(attempts, 1), OUTBOX_BACKOFF_MINUTES.length) - 1;
    return OUTBOX_BACKOFF_MINUTES[index];
  }

  #count(outcomes) {
    const total = status => outcomes.filter(outcome => outcome === status).length;
    return { sent: total(OUTBOX_STATUS.SENT), retried: total(OUTBOX_STATUS.PENDING), failed: total(OUTBOX_STATUS.FAILED) };
  }
}

export default new EmailOutboxService();
