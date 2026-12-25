import { MAIL_KIND } from '~/constants/notificationMail.js';
import {
  COMEBACK_CONCURRENCY, COMEBACK_MAX_SCHOLARSHIPS, COMEBACK_MAX_USERS, COMEBACK_MIN_POINTS, MATCH_LEVEL,
} from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { NOTIFICATION_CHANNEL } from '~/constants/notificationPreference.js';
import { SIMULATION_SKIP } from '~/constants/notificationSimulation.js';
import { chunk } from '~/utils/chunk.js';
import comebackModel from '~/models/notification/comeback.model.js';
import notificationModel from '~/models/notification/notification.model.js';
import forYouService from '~/services/forYou/forYou.service.js';
import comebackMatchService from '~/services/notification/comebackMatch.service.js';
import mailService from '~/services/notification/mail.service.js';
import preferenceService from '~/services/notification/preference.service.js';

/**
 * Mức 3 "Có thể bạn quan tâm": mail mời quay lại cho người 3 ngày liền không vào web. So MỌI học bổng đang mở với
 * thói quen 30 ngày và hồ sơ (comebackMatch.service). Không học bổng nào khớp đủ thì không gửi gì.
 * Dòng trên chuông cũng là dấu "đợt nghỉ này đã gửi rồi" (comeback.model đọc lại).
 */
class ComebackService {
  /** Job 8:00 mỗi ngày. */
  async run(now = new Date()) {
    const userIds = await comebackModel.findInactiveUserIds(now, COMEBACK_MAX_USERS);
    if (userIds.length === 0) return { checked: 0, created: 0, mailed: 0 };

    const channels = await preferenceService.channelsFor(userIds);
    const wanted = userIds.filter(userId => channels.get(userId).interest !== NOTIFICATION_CHANNEL.OFF);
    const scholarships = await comebackModel.findOpenScholarships();
    const rows = [];
    // await trong vòng lặp có chủ ý: mỗi người đọc DB vài truy vấn, giới hạn số người chấm cùng lúc
    for (const group of chunk(wanted, COMEBACK_CONCURRENCY)) {
      const results = await Promise.all(group.map(userId => this.#suggest(userId, scholarships, now)));
      rows.push(...results.flatMap(result => result.rows));
    }

    const saved = await this.#save(rows, now);
    return { checked: userIds.length, ...saved };
  }

  /**
   * Mô phỏng cho một người, coi như họ vừa nghỉ đủ 3 ngày. Không tạo được gì thì `skipped` cho biết vì sao.
   * Chọn học bổng y như job thật: chưa khớp đủ tiêu chí thì không lấy, để mail lúc trình bày đúng với luật.
   */
  async runForUser(userId, now = new Date()) {
    const channels = await preferenceService.channelsFor([userId]);
    if (channels.get(userId).interest === NOTIFICATION_CHANNEL.OFF) {
      return { created: 0, mailed: 0, skipped: SIMULATION_SKIP.CHANNEL_OFF };
    }

    const scholarships = await comebackModel.findOpenScholarships();
    const { rows, skipped } = await this.#suggest(userId, scholarships, now);
    const saved = await this.#save(rows, now, { isTest: true });
    if (skipped !== SIMULATION_SKIP.NO_MATCH) return { ...saved, skipped };

    // Học bổng đạt luật đã báo hết (bấm mô phỏng nhiều lần): trả id để nút mô phỏng gửi lại đúng các học bổng đó
    const repeat = await this.#suggest(userId, scholarships, now, { includeNotified: true });
    return { ...saved, skipped, repeatIds: repeat.rows.map(row => row.scholarship_id) };
  }

  // Các học bổng đáng mời nhất cho một người: chưa báo bao giờ, chưa mở xem trong 30 ngày, chưa lưu / nộp,
  // không trượt điều kiện, khớp đủ tiêu chí. Lượt xem vẫn tính vào thói quen, chỉ không mời lại đúng học bổng đó.
  async #suggest(userId, scholarships, now, { includeNotified = false } = {}) {
    const [context, notifiedIds] = await Promise.all([
      forYouService.buildUserContext(userId, now),
      notificationModel.findNotifiedScholarshipIds(userId),
    ]);
    if (context.interests.totalPoints < COMEBACK_MIN_POINTS) return { rows: [], skipped: SIMULATION_SKIP.FEW_POINTS };

    const seenIds = new Set([...(includeNotified ? [] : notifiedIds), ...context.viewedIds]);
    const fresh = scholarships.filter(scholarship => !seenIds.has(scholarship.id));
    const eligible = forYouService.eligibleCandidates(context, fresh);
    const compared = eligible.map(scholarship => ({ id: scholarship.id, ...comebackMatchService.match(context, scholarship) }));
    const passed = compared.filter(item => item.passed);
    const picked = passed.sort(this.#byBestMatch).slice(0, COMEBACK_MAX_SCHOLARSHIPS);

    const rows = picked.map(item => this.#toRow(userId, item));
    return { rows, skipped: rows.length === 0 ? SIMULATION_SKIP.NO_MATCH : null };
  }

  // Khớp nhiều hơn đứng trước, bằng nhau thì khớp thói quen nhiều hơn
  #byBestMatch(left, right) {
    return right.matched - left.matched || right.habitCount - left.habitCount;
  }

  async #save(rows, now, { isTest = false } = {}) {
    const inserted = await notificationModel.insertIgnoreDuplicates(rows);
    const mailed = await mailService.queue(MAIL_KIND.COMEBACK, inserted, now, { isTest });
    return { created: inserted.length, mailed };
  }

  #toRow(userId, { id, score, reason }) {
    return {
      user_id: userId,
      type: NOTIFICATION_TYPE.NEW_MATCH,
      scholarship_id: id,
      milestone: 0,
      match_level: MATCH_LEVEL.INTEREST,
      match_reasons: [reason],
      match_score: Number(score.toFixed(4)),
    };
  }
}

export default new ComebackService();
