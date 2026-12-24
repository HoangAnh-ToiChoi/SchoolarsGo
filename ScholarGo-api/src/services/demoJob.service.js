import { getFrontendUrl } from '~/configs/app.config.js';
import { isMailConfigured, sendMail } from '~/configs/email.js';
import { ALERT_ID_CHUNK } from '~/constants/alert.js';
import { DEMO_CANDIDATE_LIMIT, DEMO_PROFILE_REASON, DEMO_SKIP, DEMO_SOURCE } from '~/constants/job.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { compactFilters, isFilterError } from '~/utils/alertFilter.js';
import { chunk } from '~/utils/chunk.js';
import { addDays, daysBetween, REMIND_DAYS, toVnDate, vnToday } from '~/utils/deadline.js';
import { buildDeadlineMail, buildNewMatchMail } from '~/utils/demoMail.js';
import alertModel from '~/models/alert.model.js';
import alertMatchModel from '~/models/alertMatch.model.js';
import demoModel from '~/models/demo.model.js';
import notificationModel from '~/models/notification.model.js';
import notificationService from '~/services/notification.service.js';

/**
 * Bản demo cho nút "Chạy ngay" ở trang admin: chọn ngẫu nhiên học bổng THẬT đang mở, tạo thông báo cho đúng người
 * bấm và gửi email riêng, nên lần nào bấm cũng có kết quả để trình bày. Người dùng khác không nhận gì.
 * Email gửi nền (Brevo có lúc chậm tới 10 giây): tạo thông báo xong là trả kết quả, mail tới sau vài giây.
 */
class DemoJobService {
  /** Lưu giúp một học bổng còn 1–14 ngày, tạo nhắc hạn bằng đúng luật thật, rồi gửi email nhắc. */
  async remindDeadline(userId, { now = new Date() } = {}) {
    const today = vnToday(now);
    const window = { fromDay: today, toDay: addDays(today, REMIND_DAYS.at(-1)), limit: DEMO_CANDIDATE_LIMIT };
    const candidates = await demoModel.findOpenScholarships(window);
    const scholarship = this.#pickRandom(candidates, 1)[0];
    if (!scholarship) return { mailQueued: false, skipped: DEMO_SKIP.NO_DUE };

    await demoModel.saveScholarship(userId, scholarship.id);
    await notificationService.generateDeadlineReminders({ userId, now });

    const daysLeft = daysBetween(today, toVnDate(scholarship.deadline));
    const result = this.#queueMail(userId, buildDeadlineMail, { scholarship, daysLeft });
    return { scholarship: scholarship.title, daysLeft, ...result };
  }

  /**
   * Báo học bổng chưa từng báo: mức 1 lấy 1 học bổng khớp mỗi bộ lọc đang theo dõi (chưa theo dõi / không còn học bổng
   * khớp thì chọn ngẫu nhiên 1), mức 2 chọn ngẫu nhiên 1, rồi gửi email.
   */
  async alertNewScholarships(userId, { now = new Date() } = {}) {
    const [candidates, matched, alerts] = await Promise.all([
      demoModel.findOpenScholarships({ fromDay: vnToday(now), limit: DEMO_CANDIDATE_LIMIT }),
      demoModel.findMatchedScholarshipIds(userId),
      alertModel.findAllByUser(userId),
    ]);
    const fresh = candidates.filter(item => !matched.has(item.id));
    if (fresh.length === 0) return { mailQueued: false, skipped: DEMO_SKIP.NO_NEW };

    const enabled = alerts.filter(alert => alert.enabled);
    const byFilter = await this.#pickByAlerts(enabled, fresh);
    let source = DEMO_SOURCE.FILTER;
    if (byFilter.length === 0) source = enabled.length > 0 ? DEMO_SOURCE.NO_MATCH : DEMO_SOURCE.NO_ALERT;
    const filter = byFilter.length > 0 ? byFilter : this.#pickRandom(fresh, 1).map(scholarship => ({ scholarship, alert: null }));
    const usedIds = new Set(filter.map(item => item.scholarship.id));
    const profile = this.#pickRandom(fresh.filter(item => !usedIds.has(item.id)), 1).map(scholarship => ({ scholarship }));
    const rows = [...filter.map(item => this.#toFilterRow(userId, item)), ...profile.map(item => this.#toProfileRow(userId, item))];
    await notificationModel.insertIgnoreDuplicates(rows);

    const result = this.#queueMail(userId, buildNewMatchMail, { filter, profile, source });
    return { source, alerts: enabled.length, filter: filter.length, profile: profile.length, ...result };
  }

  // Mỗi bộ lọc lấy ngẫu nhiên 1 học bổng khớp, không trùng giữa các bộ lọc. Lọc bằng đúng hàm của lịch thật
  async #pickByAlerts(alerts, fresh) {
    const idParts = chunk(fresh.map(item => item.id), ALERT_ID_CHUNK);
    const matchedIds = await Promise.all(alerts.map(alert => this.#matchingIds(alert, idParts)));
    const byId = new Map(fresh.map(item => [item.id, item]));
    const used = new Set();
    const picks = [];
    alerts.forEach((alert, index) => {
      const id = this.#pickRandom(matchedIds[index].filter(item => !used.has(item)), 1)[0];
      if (!id) return;
      used.add(id);
      picks.push({ scholarship: byId.get(id), alert });
    });
    return picks;
  }

  // try/catch có chủ ý: bộ lọc cũ không còn dựng được truy vấn thì coi như không khớp, các bộ lọc khác vẫn chạy
  async #matchingIds(alert, idParts) {
    try {
      const parts = await Promise.all(idParts.map(ids => alertMatchModel.findMatchingIds(compactFilters(alert.filters), ids)));
      return parts.flat();
    } catch (err) {
      if (isFilterError(err)) return [];
      throw err;
    }
  }

  // Không await: trả kết quả ngay, lỗi gửi (Brevo chậm / từ chối) chỉ ghi log, không làm hỏng thông báo đã tạo
  #queueMail(userId, build, data) {
    if (!isMailConfigured()) return { mailQueued: false, skipped: DEMO_SKIP.MAIL_OFF };

    this.#send(userId, build, data).catch(err => console.warn('[Demo] Gửi email thất bại:', err.code ?? err.message));
    return { mailQueued: true, skipped: null };
  }

  async #send(userId, build, data) {
    const recipient = await demoModel.findRecipient(userId);
    const { subject, html, text } = build({ name: recipient?.full_name, frontendUrl: getFrontendUrl(), ...data });
    await sendMail({ to: recipient.email, subject, html, text });
  }

  // Giống dòng của lịch thật (alertMatch.service): có alert_id thì chuông hiện đúng nhãn bộ lọc
  #toFilterRow(userId, { scholarship, alert }) {
    return {
      user_id: userId,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: scholarship.id,
      milestone: 0,
      match_level: MATCH_LEVEL.FILTER,
      alert_id: alert?.id ?? null,
      alert_filters: alert?.filters ?? null,
    };
  }

  #toProfileRow(userId, { scholarship }) {
    return {
      user_id: userId,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: scholarship.id,
      milestone: 0,
      match_level: MATCH_LEVEL.PROFILE,
      match_reasons: [DEMO_PROFILE_REASON],
    };
  }

  // Lấy ngẫu nhiên `count` phần tử khác nhau (Fisher–Yates trên bản sao)
  #pickRandom(items, count) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count);
  }
}

export default new DemoJobService();
