import { AppError, notification as notificationErrors } from '~/constants/errors.js';
import { MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { NEW_MATCH_LIMIT, NEW_MATCH_VISIBLE_DAYS, NOTIFICATION_TYPE } from '~/constants/notification.js';
import { DAY_MS } from '~/constants/time.js';
import { daysLeft } from '~/utils/deadline.js';
import notificationModel from '~/models/notification/notification.model.js';
import deadlineReminderService from '~/services/notification/deadlineReminder.service.js';

// Chỉ gợi ý do hệ thống tự đoán (hồ sơ, thói quen) mới có nút "Không quan tâm"; bộ lọc thì người dùng tự bỏ theo dõi
const DISMISSIBLE_LEVELS = Object.freeze([MATCH_LEVEL.PROFILE, MATCH_LEVEL.INTEREST]);

/** Chuông thông báo: danh sách và các thao tác của người dùng. Mọi thao tác lọc theo user_id: không phải của mình → 404. */
class NotificationService {
  /** Nhắc hạn + học bổng mới, mới nhất trước. */
  async getAll(userId, { limit = 30, now = new Date() } = {}) {
    const [reminders, newMatches] = await Promise.all([
      deadlineReminderService.listForUser(userId, { now, limit }),
      this.#findNewMatches(userId, now),
    ]);
    const rows = [...reminders, ...newMatches].sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at));

    const data = this.#keepNewest(rows.filter(row => this.#isOpen(row, now))).map(row => this.#toItem(row, now));
    return { data, unread: data.filter(item => !item.read_at).length };
  }

  async markRead(userId, notificationId) {
    const found = await notificationModel.markRead(userId, notificationId);
    if (!found) throw new AppError(notificationErrors.NOT_FOUND);
    return { id: notificationId };
  }

  async markAllRead(userId) {
    return { updated: await notificationModel.markAllRead(userId) };
  }

  /** Bấm mở một thông báo (admin đo hiệu quả từng mức). */
  async open(userId, notificationId, now = new Date()) {
    const opened = await notificationModel.markOpened(userId, notificationId, now.toISOString());
    if (!opened) throw new AppError(notificationErrors.NOT_FOUND);
    return { id: notificationId };
  }

  /** "Không quan tâm": ẩn khỏi chuông và thành điểm âm cho bộ điểm "Dành cho bạn". */
  async dismiss(userId, notificationId, now = new Date()) {
    const row = await notificationModel.findLevel(userId, notificationId);
    if (!row) throw new AppError(notificationErrors.NOT_FOUND);
    if (!DISMISSIBLE_LEVELS.includes(row.match_level)) throw new AppError(notificationErrors.NOT_DISMISSIBLE);

    await notificationModel.dismiss(userId, notificationId, now.toISOString());
    return { id: notificationId };
  }

  async #findNewMatches(userId, now) {
    const since = new Date(now.getTime() - NEW_MATCH_VISIBLE_DAYS * DAY_MS);
    const options = { limit: NEW_MATCH_LIMIT, since: since.toISOString() };
    return notificationModel.findByUserAndType(userId, NOTIFICATION_TYPE.NEW_MATCH, options);
  }

  // Học bổng admin đã tắt hoặc quá hạn thì ẩn
  #isOpen({ scholarships: scholarship }, now) {
    if (!scholarship || scholarship.is_active === false) return false;
    return !scholarship.deadline || daysLeft(scholarship.deadline, now) >= 0;
  }

  // Mỗi học bổng chỉ giữ thông báo mới nhất của từng loại (mốc 1 thay mốc 7)
  #keepNewest(rows) {
    const seen = new Set();
    return rows.filter(row => {
      const key = `${row.type}:${row.scholarships.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  #toItem(row, now) {
    const { id, slug, title, provider, deadline } = row.scholarships;
    return {
      id: row.id,
      type: row.type,
      milestone: row.milestone,
      days_left: deadline ? daysLeft(deadline, now) : null,
      application_id: row.application_id,
      alert: row.scholarship_alerts ?? null,
      // Mức của học bổng mới kèm lý do, chuông hiển thị: 1 khớp bộ lọc, 2 hợp hồ sơ, 3 có thể bạn quan tâm
      match_level: row.match_level ?? null,
      match_reasons: row.match_reasons ?? null,
      match_score: row.match_score ?? null,
      opened_at: row.opened_at ?? null,
      read_at: row.read_at,
      created_at: row.created_at,
      scholarship: { id, slug, title, provider, deadline },
    };
  }
}

export default new NotificationService();
