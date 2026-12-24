import { ALERT_ID_CHUNK, ALERT_INSERT_CHUNK } from '~/constants/alert.js';
import { NOTIFY_WEEKLY_BUDGET } from '~/constants/notificationPipeline.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { chunk } from '~/utils/chunk.js';
import { vnWeekStart } from '~/utils/deadline.js';
import { createSingleFlight } from '~/utils/singleFlight.js';
import alertMatchModel from '~/models/alertMatch.model.js';
import notificationModel from '~/models/notification.model.js';
import alertMatchService from '~/services/alertMatch.service.js';
import interestMatchService from '~/services/interestMatch.service.js';
import notificationDeliveryService from '~/services/notificationDelivery.service.js';
import notificationPreferenceService from '~/services/notificationPreference.service.js';
import profileMatchService from '~/services/profileMatch.service.js';

// Cột tùy chọn của dòng new_match: điền null cho đủ để một lần ghi nhiều mức cùng tập cột
const OPTIONAL_COLUMNS = Object.freeze({ alert_id: null, alert_filters: null, match_reasons: null, match_score: null });

/**
 * Luồng thông báo học bổng mới (docs/notifications/spec.md 4.1): 3 bộ so khớp trả ứng viên → gộp (mức nhỏ ưu tiên,
 * mỗi cặp người–học bổng một dòng, bỏ kênh off, cắt theo ngân sách tuần) → ghi notifications → giao theo kênh.
 */
class NotificationPipelineService {
  #flight = createSingleFlight();

  /** Lượt theo lịch (mỗi giờ): học bổng chưa xét. Trong một tiến trình, lần gọi chồng dùng chung lượt đang chạy. */
  async runScheduled({ now = new Date() } = {}) {
    return this.#flight.run('pipeline', () => this.#runScheduled(now));
  }

  // Ghi thông báo trước, đánh dấu đã xét sau: sập giữa chừng thì lượt sau xét lại, UNIQUE chặn báo trùng
  async #runScheduled(now) {
    const scholarships = await alertMatchModel.findUncheckedByRank();
    if (scholarships.length === 0) return { checked: 0, filter: 0, profile: 0, interest: 0, mailQueued: 0, budgetCut: 0 };

    const result = await this.runNewScholarships(scholarships, now);
    await this.#markChecked(scholarships, now);
    return { checked: scholarships.length, ...result };
  }

  /**
   * Đưa các học bổng qua 3 bộ so khớp. userId + simulate (mô phỏng ở trang admin): chỉ xét một người và coi học bổng
   * thật đang mở là "vừa thêm". Trả số dòng mới mỗi mức, số mail xếp hàng, số ứng viên bị cắt vì hết ngân sách.
   */
  async runNewScholarships(scholarships, now = new Date(), { userId = null, simulate = false } = {}) {
    const ids = scholarships.map(scholarship => scholarship.id);
    const [filterRows, profileRows, interestRows] = await Promise.all([
      alertMatchService.collect(scholarships, now, { userId, ignoreEnabledAt: simulate }),
      this.#optional('hồ sơ', () => profileMatchService.collect(ids, now, { userId })),
      this.#optional('thói quen', () => interestMatchService.collect(scholarships, now, { userId })),
    ]);

    const { rows, budgetCut } = await this.#merge([...filterRows, ...profileRows, ...interestRows], now);
    const parts = chunk(rows, ALERT_INSERT_CHUNK);
    const inserted = (await Promise.all(parts.map(part => notificationModel.insertIgnoreDuplicates(part)))).flat();
    const delivery = await notificationDeliveryService.dispatch(inserted, now);

    return { ...this.#countByLevel(inserted), mailQueued: delivery.instant, budgetCut };
  }

  // try/catch có chủ ý: mức 2 / 3 lỗi (AI chậm, DB tạm lỗi) chỉ bỏ mức đó, mức 1 vẫn báo và học bổng vẫn được đánh dấu
  async #optional(name, run) {
    try {
      return await run();
    } catch (err) {
      console.warn(`[Pipeline] Bỏ qua mức ${name}:`, err.message);
      return [];
    }
  }

  async #merge(candidates, now) {
    const unique = this.#keepHighestLevel(candidates);
    const allowed = await notificationPreferenceService.dropMuted(unique);
    const used = await this.#loadUsedBudget(allowed, now);

    const rows = [];
    for (const row of allowed) {
      const count = used.get(row.user_id) ?? 0;
      if (count >= NOTIFY_WEEKLY_BUDGET) continue;
      used.set(row.user_id, count + 1);
      rows.push({ ...OPTIONAL_COLUMNS, ...row });
    }
    return { rows, budgetCut: allowed.length - rows.length };
  }

  // Mức 1 (người dùng tự khai) > 2 (hồ sơ) > 3 (đoán từ hành vi): một học bổng chỉ báo một lần, theo mức chắc nhất
  #keepHighestLevel(candidates) {
    const sorted = [...candidates].sort((left, right) => left.match_level - right.match_level);
    const seen = new Set();
    return sorted.filter(row => {
      const key = `${row.user_id}:${row.scholarship_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  async #loadUsedBudget(rows, now) {
    const userIds = [...new Set(rows.map(row => row.user_id))];
    const parts = chunk(userIds, ALERT_ID_CHUNK);
    const since = vnWeekStart(now);
    const used = (await Promise.all(parts.map(part => notificationModel.findNewMatchUsersSince(since, part)))).flat();

    const counts = new Map();
    for (const { user_id: userId } of used) counts.set(userId, (counts.get(userId) ?? 0) + 1);
    return counts;
  }

  async #markChecked(scholarships, now) {
    const ids = scholarships.map(scholarship => scholarship.id);
    const parts = chunk(ids, ALERT_ID_CHUNK);
    const checkedAt = now.toISOString();

    await Promise.all(parts.map(part => alertMatchModel.markChecked(part, checkedAt)));
  }

  #countByLevel(rows) {
    const total = level => rows.filter(row => row.match_level === level).length;
    return { filter: total(MATCH_LEVEL.FILTER), profile: total(MATCH_LEVEL.PROFILE), interest: total(MATCH_LEVEL.INTEREST) };
  }
}

export default new NotificationPipelineService();
