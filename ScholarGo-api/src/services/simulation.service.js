import { APPLICATION_DRAFT } from '~/constants/application.js';
import {
  SIMULATION_CANDIDATE_LIMIT, SIMULATION_DAYS_BEFORE_DEADLINE, SIMULATION_SKIP,
} from '~/constants/notificationPipeline.js';
import { addDays, toVnDate, vnToday } from '~/utils/deadline.js';
import notificationModel from '~/models/notification.model.js';
import simulationModel from '~/models/simulation.model.js';
import emailOutboxService from '~/services/emailOutbox.service.js';
import notificationService from '~/services/notification.service.js';
import notificationPipelineService from '~/services/notificationPipeline.service.js';
import weeklyDigestService from '~/services/weeklyDigest.service.js';

// Lấy dư học bổng đang mở để còn đủ học bổng chưa báo sau khi lọc
const OPEN_POOL = SIMULATION_CANDIDATE_LIMIT * 4;
// Tìm học bổng đã lưu / đơn nháp có hạn trong một năm tới
const DUE_LOOKAHEAD_DAYS = 366;

/**
 * Mô phỏng ở trang admin (spec 4.8): chạy ĐÚNG code thật cho một người (admin đang bấm), chỉ đổi "thời điểm" hoặc
 * coi học bổng thật đang mở là "vừa thêm". Không bốc ngẫu nhiên, không tự lưu học bổng hộ. Mỗi lần xong thì gửi
 * hàng đợi mail ngay để mail tới hộp thư không phải chờ worker mỗi phút.
 */
class SimulationService {
  /** Học bổng thật đang mở mà người này chưa được báo → đi qua 3 bộ so khớp như thể vừa được thêm. */
  async newScholarships(userId, now = new Date()) {
    const [open, notifiedRows] = await Promise.all([
      simulationModel.findOpenScholarships(OPEN_POOL),
      notificationModel.findNotifiedScholarshipIds(userId),
    ]);
    const notified = new Set(notifiedRows.map(row => row.scholarship_id));
    const fresh = open.filter(scholarship => !notified.has(scholarship.id)).slice(0, SIMULATION_CANDIDATE_LIMIT);
    if (fresh.length === 0) return { candidates: 0, skipped: SIMULATION_SKIP.NO_NEW };

    const result = await notificationPipelineService.runNewScholarships(fresh, now, { userId, simulate: true });
    const outbox = await emailOutboxService.processBatch({ now });
    return { candidates: fresh.length, ...result, sent: outbox.sent, skipped: null };
  }

  /** Học bổng đã lưu / đơn nháp có hạn gần nhất → tua tới 1 ngày trước hạn rồi chạy nhắc hạn thật. */
  async deadline(userId, now = new Date()) {
    const target = await this.#findNearestDue(userId, vnToday(now));
    if (!target) return { reminders: 0, skipped: SIMULATION_SKIP.NO_SAVED };

    const deadlineDay = toVnDate(target.deadline);
    const simulatedDay = addDays(deadlineDay, -SIMULATION_DAYS_BEFORE_DEADLINE);
    const simulatedNow = new Date(`${simulatedDay}T08:00:00+07:00`);
    const options = { userId, now: simulatedNow, deliver: true, scholarshipId: target.scholarship_id };

    const reminders = await notificationService.generateDeadlineReminders(options);
    const outbox = await emailOutboxService.processBatch({ now });
    return { scholarshipId: target.scholarship_id, deadline: deadlineDay, simulatedDay, reminders, sent: outbox.sent, skipped: null };
  }

  /** Mail tóm tắt tuần cho riêng người này (không đánh dấu, bấm lại được). */
  async digest(userId, now = new Date()) {
    const preview = await weeklyDigestService.sendPreview(userId, { now });
    if (preview.skipped) return preview;

    const outbox = await emailOutboxService.processBatch({ now });
    return { ...preview, sent: outbox.sent };
  }

  /** Gửi hàng đợi ngay, không chờ worker mỗi phút. */
  async flushOutbox(now = new Date()) {
    return emailOutboxService.processBatch({ limit: SIMULATION_CANDIDATE_LIMIT, now });
  }

  // Cả học bổng đã lưu và đơn nháp (đơn đã nộp thì không nhắc nữa), hạn gần nhất trước
  async #findNearestDue(userId, today) {
    const until = addDays(today, DUE_LOOKAHEAD_DAYS);
    const [saved, applications] = await Promise.all([
      notificationModel.findSavedDueBetween(today, until, userId),
      notificationModel.findApplicationsDueBetween(today, until, userId),
    ]);
    const drafts = applications.filter(application => application.status === APPLICATION_DRAFT);
    const candidates = [...saved, ...drafts].sort((left, right) => String(left.deadline).localeCompare(String(right.deadline)));

    return candidates[0] ?? null;
  }
}

export default new SimulationService();
