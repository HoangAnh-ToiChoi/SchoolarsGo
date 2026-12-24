import { AppError, notification as notificationErrors } from '~/constants/errors.js';
import notificationModel from '~/models/notification.model.js';
import {
  NEW_MATCH_LIMIT, NEW_MATCH_VISIBLE_DAYS, NOTIFICATION_INSERT_CHUNK, NOTIFICATION_TYPE,
} from '~/constants/notification.js';
import { NOTIFICATION_CHANNEL } from '~/constants/notificationPreference.js';
import { DAY_MS } from '~/constants/time.js';
import { chunk } from '~/utils/chunk.js';
import { REMIND_DAYS, vnToday, addDays, toVnDate, daysBetween, milestoneFor } from '~/utils/deadline.js';
import notificationDeliveryService from '~/services/notificationDelivery.service.js';
import notificationPreferenceService from '~/services/notificationPreference.service.js';

/**
 * Nhắc hạn nộp: MỘT nơi quyết định "có nhắc người này về học bổng này không", luôn tính lại từ trạng thái hiện tại
 * (đang lưu, đơn nháp, đơn đã nộp, hạn nộp hiện tại). Dòng trong bảng notifications chỉ giữ mốc đã báo và read_at;
 * bỏ lưu, nộp đơn, xóa nháp, dời hạn không cần dọn dòng cũ vì lúc đọc dòng không còn lý do thì không hiện.
 */
class NotificationService {
  /**
   * Ghi mốc nhắc còn thiếu. Job gọi mỗi sáng cho mọi người (userId = null); lưu học bổng / tạo đơn gọi cho riêng
   * người đó để chuông có ngay. Chạy lại nhiều lần không tạo trùng (UNIQUE theo mốc + ngày hạn).
   */
  async generateDeadlineReminders({ userId = null, now = new Date(), deliver = false, scholarshipId = null } = {}) {
    const today = vnToday(now);
    const reasons = await this.#loadReasons(today, userId);
    // scholarshipId: mô phỏng "tua tới hạn" chỉ một học bổng, không ghi mốc giả cho học bổng khác
    const planned = this.#plannedRows(reasons, today).filter(row => !scholarshipId || row.scholarship_id === scholarshipId);
    const rows = await notificationPreferenceService.dropMuted(planned);
    const parts = chunk(rows, NOTIFICATION_INSERT_CHUNK);
    const inserted = (await Promise.all(parts.map(part => notificationModel.insertIgnoreDuplicates(part)))).flat();
    // Chỉ job sáng / mô phỏng gửi mail; lưu học bổng hay mở chuông thì chỉ ghi chuông (người dùng đang ở trên web)
    if (deliver) await notificationDeliveryService.dispatch(inserted, now);
    return inserted.length;
  }

  /** Báo rằng quan hệ của người dùng với học bổng vừa đổi. Lỗi chỉ ghi log, không làm hỏng thao tác chính. */
  async refreshUserReminders(userId) {
    try {
      await this.generateDeadlineReminders({ userId });
    } catch (err) {
      console.warn('[Notification] Không tạo được nhắc hạn:', err.message);
    }
  }

  // Lý do nhắc hiện tại theo cặp "người:học bổng", chỉ học bổng còn bật có hạn trong 0–14 ngày tới
  async #loadReasons(today, userId) {
    const until = this.#windowEnd(today);
    const [saved, applications] = await Promise.all([
      notificationModel.findSavedDueBetween(today, until, userId),
      notificationModel.findApplicationsDueBetween(today, until, userId),
    ]);
    return this.#currentReasons(saved, applications);
  }

  #windowEnd(today) {
    return addDays(today, REMIND_DAYS.at(-1) + 1);
  }

  // Đơn nháp thắng mục đã lưu (bấm mở trang đơn); đơn đã nộp thì thôi nhắc dù vẫn còn lưu.
  // Mỗi người chỉ có một đơn cho mỗi học bổng (UNIQUE) nên đơn ghi đè mục đã lưu là đủ
  #currentReasons(saved, applications) {
    const reasons = new Map();
    for (const item of saved) reasons.set(this.#pairKey(item), this.#toReason(item, null));
    for (const app of applications) {
      const key = this.#pairKey(app);
      if (app.status === 'draft') reasons.set(key, this.#toReason(app, app.application_id));
      else reasons.delete(key);
    }
    return reasons;
  }

  #pairKey({ user_id: userId, scholarship_id: scholarshipId }) {
    return `${userId}:${scholarshipId}`;
  }

  #toReason(item, applicationId) {
    return {
      user_id: item.user_id,
      scholarship_id: item.scholarship_id,
      application_id: applicationId,
      deadline_day: toVnDate(item.deadline),
    };
  }

  #plannedRows(reasons, today) {
    const rows = [];
    for (const reason of reasons.values()) {
      const milestone = milestoneFor(daysBetween(today, reason.deadline_day));
      if (milestone === null) continue;
      rows.push({ ...reason, type: NOTIFICATION_TYPE.DEADLINE, milestone });
    }
    return rows;
  }

  async getAll(userId, { limit = 30, now = new Date() } = {}) {
    const today = vnToday(now);
    const window = { fromDay: today, toDay: this.#windowEnd(today), limit };
    const [reasons, stored, newMatches, channels] = await Promise.all([
      this.#loadReasons(today, userId),
      notificationModel.findDeadlineByUser(userId, window),
      this.#findNewMatches(userId, now),
      notificationPreferenceService.channelsFor([userId]),
    ]);
    // Tắt nhắc hạn ở Cài đặt thông báo: chuông không hiện và không ghi bù mốc nào
    const deadlineOff = channels.get(userId).deadline === NOTIFICATION_CHANNEL.OFF;
    const deadlineRows = deadlineOff ? [] : await this.#fillMissing(userId, { reasons, stored, today, window });
    const rows = [...deadlineRows, ...newMatches];
    rows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const data = this.#toItems(rows, reasons, userId, today);
    return { data, unread: data.filter(n => !n.read_at).length };
  }

  // Ghi bù mốc còn thiếu (job lỡ giờ, hạn vừa dời) rồi đọc lại; đủ rồi thì không ghi DB
  async #fillMissing(userId, { reasons, stored, today, window }) {
    const storedKeys = new Set(stored.map(row => this.#milestoneKey(row.scholarships?.id, row)));
    const planned = this.#plannedRows(reasons, today);
    const missing = planned.filter(row => !storedKeys.has(this.#milestoneKey(row.scholarship_id, row)));
    if (missing.length === 0) return stored;
    await notificationModel.insertIgnoreDuplicates(missing);
    return notificationModel.findDeadlineByUser(userId, window);
  }

  #milestoneKey(scholarshipId, { deadline_day: deadlineDay, milestone }) {
    return `${scholarshipId}:${deadlineDay}:${milestone}`;
  }

  async #findNewMatches(userId, now) {
    const since = new Date(now.getTime() - NEW_MATCH_VISIBLE_DAYS * DAY_MS);
    const options = { limit: NEW_MATCH_LIMIT, since: since.toISOString() };
    return notificationModel.findByUserAndType(userId, NOTIFICATION_TYPE.NEW_MATCH, options);
  }

  // Mỗi học bổng chỉ giữ thông báo mới nhất CÒN HIỆU LỰC của từng loại (mốc 7 thay mốc 14)
  #toItems(rows, reasons, userId, today) {
    const seen = new Set();
    const data = [];
    for (const row of rows) {
      const scholarship = row.scholarships;
      const key = `${row.type}:${scholarship?.id}`;
      if (!scholarship || seen.has(key)) continue;
      const reason = reasons.get(`${userId}:${scholarship.id}`);
      const daysLeft = scholarship.deadline ? daysBetween(today, scholarship.deadline) : null;
      if (!this.#isVisible(row, reason, daysLeft)) continue;
      seen.add(key);
      data.push(this.#toItem(row, reason, daysLeft));
    }
    return data;
  }

  /** Ẩn học bổng admin đã tắt hoặc quá hạn; nhắc hạn còn cần lý do hiện tại và đúng ngày hạn hiện tại. */
  #isVisible(row, reason, daysLeft) {
    const expired = daysLeft !== null && daysLeft < 0;
    if (expired || row.scholarships.is_active === false) return false;
    if (row.type !== NOTIFICATION_TYPE.DEADLINE) return true;
    // Hạn dời hoặc học bổng gia hạn sang đợt mới: mốc của ngày hạn cũ không còn đúng
    return Boolean(reason) && reason.deadline_day === row.deadline_day;
  }

  #toItem(row, reason, daysLeft) {
    const { id, slug, title, provider, deadline } = row.scholarships;
    const isDeadline = row.type === NOTIFICATION_TYPE.DEADLINE;
    return {
      id: row.id,
      type: row.type,
      milestone: row.milestone,
      days_left: daysLeft,
      // Lấy từ trạng thái hiện tại: lưu trước rồi mới tạo nháp thì dòng cũ không có đơn, xóa nháp thì về trang học bổng
      application_id: isDeadline ? reason.application_id : row.application_id,
      alert: row.scholarship_alerts ?? null,
      // new_match: 1 = khớp theo dõi, 2 = hợp hồ sơ, 3 = thói quen xem (kèm lý do, chuông hiển thị)
      match_level: row.match_level ?? null,
      match_reasons: row.match_reasons ?? null,
      match_score: row.match_score ?? null,
      opened_at: row.opened_at ?? null,
      read_at: row.read_at,
      created_at: row.created_at,
      scholarship: { id, slug, title, provider, deadline },
    };
  }

  async markRead(userId, notificationId) {
    const found = await notificationModel.markRead(userId, notificationId);
    if (!found) throw new AppError(notificationErrors.NOT_FOUND);
    return { id: notificationId };
  }

  async markAllRead(userId) {
    return { updated: await notificationModel.markAllRead(userId) };
  }
}

export default new NotificationService();
