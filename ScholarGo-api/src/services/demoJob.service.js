import { getFrontendUrl } from '~/configs/app.config.js';
import { isMailConfigured, sendMail } from '~/configs/email.js';
import { DEMO_CANDIDATE_LIMIT, DEMO_PROFILE_REASON, DEMO_SKIP } from '~/constants/job.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { addDays, daysBetween, REMIND_DAYS, toVnDate, vnToday } from '~/utils/deadline.js';
import { buildDeadlineMail, buildNewMatchMail } from '~/utils/demoMail.js';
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

  /** Báo 2 học bổng chưa từng báo: một khớp theo dõi (mức 1), một hợp hồ sơ (mức 2), rồi gửi email. */
  async alertNewScholarships(userId, { now = new Date() } = {}) {
    const [candidates, matched] = await Promise.all([
      demoModel.findOpenScholarships({ fromDay: vnToday(now), limit: DEMO_CANDIDATE_LIMIT }),
      demoModel.findMatchedScholarshipIds(userId),
    ]);
    const [filterPick, profilePick] = this.#pickRandom(candidates.filter(item => !matched.has(item.id)), 2);
    if (!filterPick) return { mailQueued: false, skipped: DEMO_SKIP.NO_NEW };

    const filter = [{ scholarship: filterPick, level: MATCH_LEVEL.FILTER, reasons: [] }];
    const profile = profilePick ? [{ scholarship: profilePick, level: MATCH_LEVEL.PROFILE, reasons: [DEMO_PROFILE_REASON] }] : [];
    await notificationModel.insertIgnoreDuplicates([...filter, ...profile].map(item => this.#toMatchRow(userId, item)));

    const result = this.#queueMail(userId, buildNewMatchMail, { filter, profile });
    return { filter: filter.length, profile: profile.length, ...result };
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

  #toMatchRow(userId, { scholarship, level, reasons }) {
    return {
      user_id: userId,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: scholarship.id,
      milestone: 0,
      match_level: level,
      match_reasons: reasons,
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
