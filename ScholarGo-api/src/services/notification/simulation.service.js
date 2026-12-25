import { randomInt } from 'node:crypto';

import { APPLICATION_DRAFT } from '~/constants/application.js';
import { MAIL_KIND } from '~/constants/notificationMail.js';
import { NOTIFICATION_CHANNEL } from '~/constants/notificationPreference.js';
import {
  SIMULATION_CANDIDATE_LIMIT, SIMULATION_DAYS_BEFORE_DEADLINE, SIMULATION_SAMPLE_SIZE, SIMULATION_SKIP,
} from '~/constants/notificationSimulation.js';
import { SUPABASE_MAX_ROWS } from '~/constants/supabase.js';
import { REMIND_DAYS, addDays, daysLeft, toVnDate, vnToday } from '~/utils/deadline.js';
import alertModel from '~/models/alert/alert.model.js';
import matchModel from '~/models/notification/match.model.js';
import notificationModel from '~/models/notification/notification.model.js';
import comebackService from '~/services/notification/comeback.service.js';
import deadlineReminderService from '~/services/notification/deadlineReminder.service.js';
import mailService from '~/services/notification/mail.service.js';
import newScholarshipService from '~/services/notification/newScholarship.service.js';
import preferenceService from '~/services/notification/preference.service.js';
import rankClient from '~/services/recommend/rankClient.js';

// Tìm học bổng đã lưu / đơn nháp có hạn trong một năm tới
const DUE_LOOKAHEAD_DAYS = 366;

/**
 * Các nút mô phỏng ở trang admin: chạy ĐÚNG code của ba luồng thật nhưng chỉ cho một người (admin đang bấm). Không tạo
 * thông báo cho ai khác, không đánh dấu học bổng đã xét. Mail vào hàng đợi như thật, controller gọi gửi ngay.
 *
 * Mail có nhãn [Test]. Chủ nhật và nhắc hạn không ra mail thì bốc ngẫu nhiên học bổng đang mở để gửi thử;
 * mời quay lại chỉ gửi học bổng đạt luật: đã báo hết thì gửi lại chính các học bổng đó, không có cái nào thì báo lý do.
 */
class SimulationService {
  /** Luồng Chủ nhật: coi học bổng đang mở mà người này chưa được báo là "vừa thêm". */
  async sunday(userId, now = new Date()) {
    const [open, notifiedIds] = await Promise.all([
      matchModel.findOpen(SUPABASE_MAX_ROWS),
      notificationModel.findNotifiedScholarshipIds(userId),
    ]);
    const notified = new Set(notifiedIds);
    const fresh = open.filter(scholarship => !notified.has(scholarship.id)).slice(0, SIMULATION_CANDIDATE_LIMIT);
    if (fresh.length === 0) {
      return this.#ensureMail(MAIL_KIND.NEW_MATCH, userId, { candidates: 0, mailed: 0, skipped: SIMULATION_SKIP.NO_NEW }, now);
    }

    const result = await newScholarshipService.notify(fresh, now, { userId, simulate: true });
    const [filterSkipped, profileSkipped] = await this.#whyNothing(userId, result);
    const outcome = { candidates: fresh.length, ...result, filterSkipped, profileSkipped, skipped: null };
    return this.#ensureMail(MAIL_KIND.NEW_MATCH, userId, outcome, now);
  }

  /** Luồng nhắc hạn: lấy học bổng có hạn gần nhất chưa gửi mail nhắc mốc 1 ngày, tua tới 1 ngày trước hạn. */
  async deadline(userId, now = new Date()) {
    const result = await this.#remindNearest(userId, now);
    return this.#ensureMail(MAIL_KIND.DEADLINE, userId, result, now);
  }

  /** Luồng mời quay lại: coi như người này vừa nghỉ đủ 3 ngày. */
  async comeback(userId, now = new Date()) {
    const { repeatIds = [], ...result } = await comebackService.runForUser(userId, now);
    if (repeatIds.length === 0) return result;

    const found = await matchModel.findMailScholarships(repeatIds);
    const ordered = found.sort((left, right) => repeatIds.indexOf(left.id) - repeatIds.indexOf(right.id));
    const mailed = await mailService.queueSample(MAIL_KIND.COMEBACK, userId, ordered, now, { isRandom: false });
    return mailed > 0 ? { ...result, mailed, skipped: null, repeated: ordered.length } : result;
  }

  /** Gửi hàng đợi mail ngay, không chờ worker mỗi phút (của mọi người, vì đây là mail thật đang chờ gửi). */
  async flushOutbox(now = new Date()) {
    return mailService.sendQueued({ now });
  }

  async #remindNearest(userId, now) {
    const [dueList, mailed] = await Promise.all([
      this.#findDueList(userId, vnToday(now)),
      notificationModel.findMailedDeadlines(userId, SIMULATION_DAYS_BEFORE_DEADLINE),
    ]);
    if (dueList.length === 0) return { created: 0, mailed: 0, skipped: SIMULATION_SKIP.NO_SAVED };

    const keyOf = (scholarshipId, day) => `${scholarshipId}:${day}`;
    const mailedKeys = new Set(mailed.map(row => keyOf(row.scholarship_id, row.deadline_day)));
    const target = dueList.find(item => !mailedKeys.has(keyOf(item.scholarship_id, toVnDate(item.deadline))));
    if (!target) return { created: 0, mailed: 0, skipped: await this.#whyNoReminder(userId) };

    const deadline = toVnDate(target.deadline);
    const simulatedDay = addDays(deadline, -SIMULATION_DAYS_BEFORE_DEADLINE);
    const simulatedNow = new Date(`${simulatedDay}T02:00:00+07:00`);
    const options = { now: simulatedNow, userId, scholarshipId: target.scholarship_id, isTest: true };
    const result = await deadlineReminderService.run(options);

    // Chuông tính theo ngày thật nên chưa hiện nếu hạn thật còn xa
    const visibleInBell = daysLeft(deadline, now) <= REMIND_DAYS.at(-1);
    const skipped = result.created + result.mailed > 0 ? null : await this.#whyNoReminder(userId);
    return { ...result, deadline, simulatedDay, visibleInBell, skipped };
  }

  // Luồng thật đã có mail thì giữ nguyên. Chưa có thì gửi mail thử, `sampled` là số học bổng đã bốc
  async #ensureMail(kind, userId, result, now) {
    if (result.mailed > 0) return result;

    const scholarships = await this.#pickRandomOpen(kind);
    const mailed = await mailService.queueSample(kind, userId, scholarships, now);
    return mailed > 0 ? { ...result, mailed, sampled: scholarships.length } : result;
  }

  // Mail "sắp tới hạn" chỉ bốc học bổng có ghi hạn nộp
  async #pickRandomOpen(kind) {
    const open = await matchModel.findOpen(SUPABASE_MAX_ROWS);
    const pool = kind === MAIL_KIND.DEADLINE ? open.filter(scholarship => scholarship.deadline) : open;
    const ids = pool.map(scholarship => scholarship.id);
    const count = Math.min(SIMULATION_SAMPLE_SIZE, ids.length);
    const picked = Array.from({ length: count }, () => ids.splice(randomInt(ids.length), 1)[0]);

    return picked.length > 0 ? matchModel.findMailScholarships(picked) : [];
  }

  // Lý do mức 1 và mức 2 không tạo được gì, null nếu mức đó có tạo
  async #whyNothing(userId, { filter, profile, cut, aiFailed }) {
    const [preferences, alerts] = await Promise.all([preferenceService.getForUser(userId), alertModel.findEnabled(userId)]);
    const noMatch = cut > 0 ? SIMULATION_SKIP.BUDGET : SIMULATION_SKIP.NO_MATCH;

    let filterSkipped = noMatch;
    if (filter > 0) filterSkipped = null;
    else if (preferences.filter === NOTIFICATION_CHANNEL.OFF) filterSkipped = SIMULATION_SKIP.CHANNEL_OFF;
    else if (alerts.length === 0) filterSkipped = SIMULATION_SKIP.NO_ALERT;

    let profileSkipped = noMatch;
    if (profile > 0) profileSkipped = null;
    else if (preferences.profile === NOTIFICATION_CHANNEL.OFF) profileSkipped = SIMULATION_SKIP.CHANNEL_OFF;
    else if (!preferences.ai_consent) profileSkipped = SIMULATION_SKIP.NO_CONSENT;
    else if (!rankClient.isEnabled()) profileSkipped = SIMULATION_SKIP.AI_OFF;
    else if (aiFailed) profileSkipped = SIMULATION_SKIP.AI_ERROR;

    return [filterSkipped, profileSkipped];
  }

  async #whyNoReminder(userId) {
    const { deadline } = await preferenceService.getForUser(userId);
    return deadline === NOTIFICATION_CHANNEL.OFF ? SIMULATION_SKIP.CHANNEL_OFF : SIMULATION_SKIP.ALREADY;
  }

  // Học bổng đã lưu và đơn nháp, hạn gần nhất trước. Đã nộp đơn thì không nhắc nữa dù vẫn còn lưu
  async #findDueList(userId, today) {
    const until = addDays(today, DUE_LOOKAHEAD_DAYS);
    const [saved, applications] = await Promise.all([
      notificationModel.findSavedDueBetween(today, until, userId),
      notificationModel.findApplicationsDueBetween(today, until, userId),
    ]);
    const drafts = applications.filter(application => application.status === APPLICATION_DRAFT);
    const submitted = applications.filter(application => application.status !== APPLICATION_DRAFT);
    const submittedIds = new Set(submitted.map(application => application.scholarship_id));

    const candidates = [...saved, ...drafts].filter(item => !submittedIds.has(item.scholarship_id));
    return candidates.sort((left, right) => String(left.deadline).localeCompare(String(right.deadline)));
  }
}

export default new SimulationService();
