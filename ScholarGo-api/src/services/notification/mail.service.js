import { getFrontendUrl } from '~/configs/app.config.js';
import { isMailConfigured, sendMail } from '~/configs/email.js';
import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import {
  MAIL_KIND, TEST_MAIL_PREFIX, OUTBOX_BACKOFF_MINUTES, OUTBOX_BATCH, OUTBOX_ERROR_MAX, OUTBOX_MAX_ATTEMPTS, OUTBOX_SEND_CONCURRENCY,
  OUTBOX_SKIP, OUTBOX_STATUS,
} from '~/constants/notificationMail.js';
import { chunk } from '~/utils/chunk.js';
import { vnToday } from '~/utils/deadline.js';
import { buildMail } from '~/utils/notification/mailContent.js';
import { createUnsubscribeToken } from '~/utils/notification/unsubscribeToken.js';
import { createSingleFlight } from '~/utils/singleFlight.js';
import mailModel from '~/models/notification/mail.model.js';
import notificationModel from '~/models/notification/notification.model.js';
import preferenceService from '~/services/notification/preference.service.js';

const MINUTE_MS = 60 * 1000;

/**
 * Phần mail của thông báo, hai bước tách rời (outbox pattern):
 *   queue()      viết mail rồi CẤT vào bảng email_outbox. Ba luồng thông báo gọi.
 *   sendQueued() mỗi phút lấy mail đến hạn ra gửi thật; lỗi thì chờ 1 / 5 / 30 / 120 phút rồi thử lại, 5 lần là thôi.
 */
class MailService {
  #flight = createSingleFlight();

  /**
   * Gộp các thông báo của mỗi người thành MỘT mail (chỉ loại người đó chọn nhận mail). Trả số mail đã xếp hàng.
   * sendAt: hẹn giờ gửi; không truyền thì gửi ở lượt worker kế tiếp. isTest: mail từ nút mô phỏng, tiêu đề có nhãn.
   */
  async queue(kind, rows, now = new Date(), { sendAt = null, isTest = false } = {}) {
    const [wanted, users] = await Promise.all([preferenceService.keepMailed(rows), this.#findUsers(rows)]);
    const recipients = this.#groupByUser(wanted, users);
    if (recipients.length === 0) return 0;

    const mails = recipients.map(recipient => this.#toMail(kind, recipient, now, { isTest }));
    // Không hẹn giờ thì bỏ trống cột: DB tự điền giờ hiện tại
    const scheduled = sendAt ? mails.map(mail => ({ ...mail, next_attempt_at: sendAt.toISOString() })) : mails;
    const queued = await mailModel.enqueue(scheduled);
    await this.#markMailed(recipients.flatMap(recipient => recipient.rows), now);
    return queued;
  }

  /**
   * Mail thử với học bổng cho trước (mô phỏng, khi luồng thật không ra mail). Không gắn với thông báo nào nên không xét
   * kênh, không ghi chuông, không đánh dấu đã gửi. isRandom = false: học bổng đúng luật nên dùng lời của mail thật,
   * `details` là dòng thông báo của từng học bổng (id → dòng) để mail ghi được lý do.
   * Trả số mail đã xếp hàng.
   */
  async queueSample(kind, userId, scholarships, now = new Date(), { isRandom = true, details = new Map() } = {}) {
    const [user] = await mailModel.findRecipients([userId]);
    if (!user?.email || scholarships.length === 0) return 0;

    const rows = scholarships.map(scholarship => ({ ...details.get(scholarship.id), id: scholarship.id, scholarships: scholarship }));
    return mailModel.enqueue([this.#toMail(kind, { ...user, rows }, now, { isTest: true, isSample: isRandom })]);
  }

  /**
   * Gửi hàng đợi ngay, chạy nền: nút mô phỏng khỏi chờ lượt mỗi phút mà cũng không giữ trang admin đợi Brevo.
   * Gọi hai lượt vì lượt đầu có thể dùng chung lô đang gửi dở, lô đó chưa có mail vừa xếp. Lỗi thì worker mỗi phút gửi bù.
   */
  async sendSoon() {
    try {
      await this.sendQueued();
      await this.sendQueued();
    } catch (err) {
      console.warn('[Outbox] Không gửi ngay được, chờ lượt mỗi phút:', err.message);
    }
  }

  /** Gửi một lô mail đến hạn. Trong một tiến trình, lần gọi chồng dùng chung lượt đang chạy. */
  async sendQueued({ limit = OUTBOX_BATCH, now = new Date() } = {}) {
    return this.#flight.run('outbox', () => this.#sendBatch(limit, now));
  }

  async #findUsers(rows) {
    const userIds = [...new Set(rows.map(row => row.user_id))];
    const parts = chunk(userIds, ALERT_ID_CHUNK);
    return (await Promise.all(parts.map(part => mailModel.findRecipients(part)))).flat();
  }

  // Người nhận kèm các dòng thông báo của họ: [{ id, email, full_name, rows }]
  #groupByUser(rows, users) {
    const recipients = users.map(user => ({ ...user, rows: rows.filter(row => row.user_id === user.id) }));
    return recipients.filter(({ email, rows: ownRows }) => email && ownRows.length > 0);
  }

  // dedupe_key theo tập thông báo: chạy lại cùng lượt không xếp trùng mail. Mail thử thì mỗi lần bấm là một mail mới
  #toMail(kind, { id: userId, email, full_name: name, rows }, now, { isTest, isSample = false }) {
    const unsubscribeUrl = kind === MAIL_KIND.DEADLINE ? null : this.#unsubscribeUrl(userId);
    const content = { name, rows, unsubscribeUrl, frontendUrl: getFrontendUrl(), today: vnToday(now), isSample };
    const { subject, html, text } = buildMail(kind, content);
    const [firstId] = rows.map(row => row.id).sort();
    const testSuffix = isTest ? `:test:${Date.now()}` : '';

    return {
      user_id: userId,
      kind,
      to_email: email,
      subject: isTest ? `${TEST_MAIL_PREFIX}${subject}` : subject,
      html,
      body_text: text,
      headers: this.#unsubscribeHeaders(unsubscribeUrl),
      dedupe_key: `${kind}:${userId}:${firstId}:${rows.length}${testSuffix}`,
    };
  }

  // Link đi qua FRONTEND_URL/api: Vercel (production) và Vite (local) đều chuyển /api về backend
  #unsubscribeUrl(userId) {
    const token = createUnsubscribeToken(userId);
    return `${getFrontendUrl()}/api/notifications/unsubscribe?token=${encodeURIComponent(token)}`;
  }

  // RFC 8058: Gmail / Outlook hiện nút "Hủy đăng ký" ngay đầu thư, bấm là gửi POST tới link (không cần mở trang)
  #unsubscribeHeaders(url) {
    if (!url) return null;
    return { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
  }

  async #markMailed(rows, now) {
    const parts = chunk(rows.map(row => row.id), ALERT_ID_CHUNK);
    await Promise.all(parts.map(part => notificationModel.markMailed(part, now.toISOString())));
  }

  // Chưa cấu hình mail: giữ nguyên hàng đợi, cấu hình xong lượt sau gửi đủ
  async #sendBatch(limit, now) {
    if (!isMailConfigured()) return { claimed: 0, sent: 0, retried: 0, failed: 0, skipped: OUTBOX_SKIP.MAIL_OFF };

    const claimed = await mailModel.claim(limit);
    const outcomes = [];
    // await trong vòng lặp có chủ ý: giới hạn số request gửi mail cùng lúc
    for (const group of chunk(claimed, OUTBOX_SEND_CONCURRENCY)) {
      const results = await Promise.all(group.map(mail => this.#sendOne(mail, now)));
      outcomes.push(...results);
    }

    const total = status => outcomes.filter(outcome => outcome === status).length;
    const counts = { sent: total(OUTBOX_STATUS.SENT), retried: total(OUTBOX_STATUS.PENDING), failed: total(OUTBOX_STATUS.FAILED) };
    return { claimed: claimed.length, ...counts, skipped: null };
  }

  // try/catch có chủ ý: một mail lỗi (hộp thư sai, Brevo từ chối) không chặn mail khác; không ghi địa chỉ ra log
  async #sendOne(mail, now) {
    try {
      const headers = mail.headers ?? undefined;
      await sendMail({ to: mail.to_email, subject: mail.subject, html: mail.html, text: mail.body_text, headers });
      await mailModel.markSent(mail.id, now.toISOString());
      return OUTBOX_STATUS.SENT;
    } catch (err) {
      return this.#retryLater(mail, err, now);
    }
  }

  // attempts đã được claim cộng 1: lần thử thứ n lỗi thì chờ OUTBOX_BACKOFF_MINUTES[n-1] phút
  async #retryLater(mail, err, now) {
    const status = mail.attempts >= OUTBOX_MAX_ATTEMPTS ? OUTBOX_STATUS.FAILED : OUTBOX_STATUS.PENDING;
    const waitMinutes = OUTBOX_BACKOFF_MINUTES[mail.attempts - 1] ?? OUTBOX_BACKOFF_MINUTES.at(-1);
    const nextAttemptAt = new Date(now.getTime() + waitMinutes * MINUTE_MS).toISOString();
    const lastError = String(err.message ?? err).slice(0, OUTBOX_ERROR_MAX);

    await mailModel.markFailed(mail.id, { status, nextAttemptAt, lastError });
    return status;
  }
}

export default new MailService();
