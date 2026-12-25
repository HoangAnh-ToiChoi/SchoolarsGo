import { APPLICATION_DRAFT } from '~/constants/application.js';
import { MAIL_KIND } from '~/constants/notificationMail.js';
import { NOTIFICATION_INSERT_CHUNK, NOTIFICATION_TYPE } from '~/constants/notification.js';
import { NOTIFICATION_CHANNEL } from '~/constants/notificationPreference.js';
import { chunk } from '~/utils/chunk.js';
import { REMIND_DAYS, addDays, daysBetween, milestoneFor, toVnDate, vnToday } from '~/utils/deadline.js';
import notificationModel from '~/models/notification/notification.model.js';
import mailService from '~/services/notification/mail.service.js';
import preferenceService from '~/services/notification/preference.service.js';

/**
 * Nhắc hạn nộp ở mốc 7 ngày và 1 ngày, cho học bổng đã lưu hoặc đơn đang nháp. "Có nhắc không" luôn tính lại từ trạng
 * thái hiện tại (#findDue), nên bỏ lưu, nộp đơn hay dời hạn không cần dọn thông báo cũ: hết lý do thì chuông không hiện.
 *
 * Ghi chuông và gửi mail là hai việc riêng: lưu học bổng hay mở chuông chỉ ghi chuông, còn mail do job 2:00 xếp cho
 * mọi mốc chưa có mailed_at. Nhờ vậy mở chuông trước giờ job chạy không làm mất mail.
 */
class DeadlineReminderService {
  /**
   * Job 2:00 mỗi ngày: ghi mốc còn thiếu rồi xếp mail, hẹn gửi lúc sendAt. userId + scholarshipId (mô phỏng): chỉ một
   * người, một học bổng, mail gửi ngay, isTest gắn nhãn lên tiêu đề.
   * Trả số thông báo mới và số mail.
   */
  async run({ now = new Date(), userId = null, scholarshipId = null, sendAt = null, isTest = false } = {}) {
    const today = vnToday(now);
    const allDue = await this.#findDue(today, userId);
    const due = scholarshipId ? allDue.filter(row => row.scholarship_id === scholarshipId) : allDue;

    const created = await this.#insert(due);
    const mailed = await this.#mail(due, { now, today, userId, sendAt, isTest });
    return { created: created.length, mailed };
  }

  /** Vừa lưu học bổng / tạo đơn: chuông có nhắc hạn ngay. Lỗi chỉ ghi log, không làm hỏng thao tác chính. */
  async refreshForUser(userId) {
    try {
      const due = await this.#findDue(vnToday(), userId);
      await this.#insert(due);
    } catch (err) {
      console.warn('[Notification] Không tạo được nhắc hạn:', err.message);
    }
  }

  /** Nhắc hạn đang còn hiệu lực của một người, cho chuông. Thiếu mốc (job lỡ giờ, hạn vừa dời) thì ghi bù. */
  async listForUser(userId, { now, limit }) {
    const today = vnToday(now);
    const window = { fromDay: today, toDay: this.#windowEnd(today), limit };
    const [due, stored, channels] = await Promise.all([
      this.#findDue(today, userId),
      notificationModel.findDeadlineByUser(userId, window),
      preferenceService.channelsFor([userId]),
    ]);
    if (channels.get(userId).deadline === NOTIFICATION_CHANNEL.OFF) return [];

    const rows = this.#hasAll(stored, due) ? stored : await this.#fillMissing(userId, due, window);
    return this.#keepCurrent(rows, due);
  }

  // Mọi mốc cần nhắc hôm nay, tính từ học bổng đã lưu và đơn ứng tuyển (chỉ học bổng còn bật, hạn trong 0–7 ngày tới)
  async #findDue(today, userId) {
    const until = this.#windowEnd(today);
    const [saved, applications] = await Promise.all([
      notificationModel.findSavedDueBetween(today, until, userId),
      notificationModel.findApplicationsDueBetween(today, until, userId),
    ]);

    // Có đơn thì đơn quyết định thay cho mục đã lưu: nháp thì nhắc và mở trang đơn, đã nộp thì thôi nhắc
    const reasons = new Map(saved.map(item => [this.#pairKey(item), item]));
    for (const application of applications) {
      if (application.status === APPLICATION_DRAFT) reasons.set(this.#pairKey(application), application);
      else reasons.delete(this.#pairKey(application));
    }
    return [...reasons.values()].map(reason => this.#toRow(reason, today));
  }

  #windowEnd(today) {
    return addDays(today, REMIND_DAYS.at(-1) + 1);
  }

  #toRow(reason, today) {
    const deadlineDay = toVnDate(reason.deadline);
    return {
      user_id: reason.user_id,
      type: NOTIFICATION_TYPE.DEADLINE,
      scholarship_id: reason.scholarship_id,
      application_id: reason.application_id ?? null,
      milestone: milestoneFor(daysBetween(today, deadlineDay)),
      deadline_day: deadlineDay,
    };
  }

  // Mốc đã có thì UNIQUE trong DB bỏ qua, chạy lại bao nhiêu lần cũng không trùng
  async #insert(rows) {
    const allowed = await preferenceService.dropMuted(rows);
    const parts = chunk(allowed, NOTIFICATION_INSERT_CHUNK);
    return (await Promise.all(parts.map(part => notificationModel.insertIgnoreDuplicates(part)))).flat();
  }

  async #mail(due, { now, today, userId, sendAt, isTest }) {
    const unmailed = await notificationModel.findUnmailedDeadlines(today, this.#windowEnd(today), userId);
    const current = this.#keepCurrentMilestone(unmailed, due);
    return mailService.queue(MAIL_KIND.DEADLINE, current, now, { sendAt, isTest });
  }

  // Còn 1 ngày thì chỉ gửi mốc 1, không gửi bù mốc 7
  #keepCurrentMilestone(rows, due) {
    const milestones = new Map(due.map(row => [this.#pairKey(row), row.milestone]));
    return this.#keepCurrent(rows, due).filter(row => milestones.get(this.#pairKey(row)) === row.milestone);
  }

  // Bỏ nhắc hạn hết lý do hoặc của ngày hạn cũ. application_id lấy theo hiện tại: lưu trước rồi mới tạo nháp thì dòng cũ chưa có đơn
  #keepCurrent(rows, due) {
    const dueByPair = new Map(due.map(row => [this.#pairKey(row), row]));
    const current = rows.filter(row => dueByPair.get(this.#pairKey(row))?.deadline_day === row.deadline_day);
    return current.map(row => ({ ...row, application_id: dueByPair.get(this.#pairKey(row)).application_id }));
  }

  #hasAll(stored, due) {
    const keyOf = row => `${row.scholarship_id}:${row.deadline_day}:${row.milestone}`;
    const keys = new Set(stored.map(keyOf));
    return due.every(row => keys.has(keyOf(row)));
  }

  async #fillMissing(userId, due, window) {
    await this.#insert(due);
    return notificationModel.findDeadlineByUser(userId, window);
  }

  #pairKey({ user_id: userId, scholarship_id: scholarshipId }) {
    return `${userId}:${scholarshipId}`;
  }
}

export default new DeadlineReminderService();
