import { getFrontendUrl } from '~/configs/app.config.js';
import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { OUTBOX_KIND } from '~/constants/emailOutbox.js';
import { NOTIFICATION_CHANNEL } from '~/constants/notificationPreference.js';
import { chunk } from '~/utils/chunk.js';
import { buildInstantMail } from '~/utils/notificationMail.js';
import emailOutboxModel from '~/models/emailOutbox.model.js';
import notificationModel from '~/models/notification.model.js';
import emailOutboxService from '~/services/emailOutbox.service.js';
import notificationPreferenceService from '~/services/notificationPreference.service.js';

/**
 * Giao thông báo vừa ghi theo kênh người dùng chọn (spec 4.5). Chuông đã có realtime nên chỉ lo phần mail:
 * kênh instant → gom mọi dòng mới của một người thành MỘT mail, xếp vào hàng đợi, đánh dấu đã mail
 * (mail tóm tắt thứ Hai không lặp lại). Kênh digest / bell không làm gì thêm.
 */
class NotificationDeliveryService {
  /** rows: dòng notifications vừa ghi (kèm `scholarships`). Trả { instant: số mail xếp hàng }. */
  async dispatch(rows, now = new Date()) {
    if (rows.length === 0) return { instant: 0 };

    const channels = await notificationPreferenceService.channelsFor(rows.map(row => row.user_id));
    const instantRows = rows.filter(row => notificationPreferenceService.channelOf(channels, row) === NOTIFICATION_CHANNEL.INSTANT);
    const byUser = this.#groupByUser(instantRows);
    if (byUser.size === 0) return { instant: 0 };

    const recipients = await this.#findRecipients([...byUser.keys()]);
    const mailed = [...byUser].filter(([userId]) => recipients.get(userId)?.email);
    const mails = mailed.map(([userId, userRows]) => this.#toMail(recipients.get(userId), userRows));
    const queued = await emailOutboxService.enqueue(mails);
    const mailedIds = mailed.flatMap(([, userRows]) => userRows.map(row => row.id));

    await notificationModel.markDigestSent(mailedIds, now.toISOString());
    return { instant: queued };
  }

  #groupByUser(rows) {
    const byUser = new Map();
    for (const row of rows) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);
    return byUser;
  }

  async #findRecipients(userIds) {
    const parts = chunk(userIds, ALERT_ID_CHUNK);
    const rows = (await Promise.all(parts.map(part => emailOutboxModel.findRecipients(part)))).flat();
    return new Map(rows.map(row => [row.id, row]));
  }

  // dedupe_key theo tập dòng: chạy lại cùng lượt không xếp trùng. Người không có email (tài khoản đã xóa) bị lọc trước
  #toMail(recipient, rows) {
    const ids = rows.map(row => row.id).sort();
    const { subject, html, text } = buildInstantMail({ name: recipient.full_name, rows, frontendUrl: getFrontendUrl() });
    const dedupeKey = `instant:${recipient.id}:${ids[0]}:${ids.length}`;

    return { user_id: recipient.id, kind: OUTBOX_KIND.INSTANT, to_email: recipient.email, subject, html, body_text: text, dedupe_key: dedupeKey };
  }
}

export default new NotificationDeliveryService();
