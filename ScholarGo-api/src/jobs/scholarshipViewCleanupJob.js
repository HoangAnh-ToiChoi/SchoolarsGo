import interactionService from '~/services/interaction/interaction.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

/** Xóa lượt xem + lượt tìm cũ hơn 30 ngày. Lỗi chỉ ghi log: lượt sau xóa bù, cá nhân hóa vẫn chỉ đọc 30 ngày. */
async function runScholarshipViewCleanup() {
  try {
    const removed = await interactionService.removeOldViews();
    console.info(`[ViewCleanup] Đã xóa ${removed} lượt xem + lượt tìm cũ`);
    return true;
  } catch (e) {
    console.error('[ViewCleanup] Lỗi khi xóa lượt xem cũ:', e.message);
    return false;
  }
}

function startScholarshipViewCleanupJob() {
  // 3:30 mỗi ngày, sau job tắt học bổng quá hạn 3:00
  scheduleVn('30 3 * * *', runScholarshipViewCleanup);
}

export { startScholarshipViewCleanupJob, runScholarshipViewCleanup };
