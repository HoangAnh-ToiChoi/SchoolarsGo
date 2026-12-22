import cron from 'node-cron';

import interactionService from '~/services/interaction.service.js';

const TIMEZONE = 'Asia/Ho_Chi_Minh';

/** Xóa lượt xem + lượt tìm cũ hơn 30 ngày. Lỗi chỉ ghi log: lượt sau xóa bù, cá nhân hóa vẫn chỉ đọc 30 ngày. */
async function runScholarshipViewCleanup() {
  try {
    const removed = await interactionService.removeOldViews();
    console.info(`[ViewCleanup] Đã xóa ${removed} lượt xem + lượt tìm cũ`);
  } catch (e) {
    console.error('[ViewCleanup] Lỗi khi xóa lượt xem cũ:', e.message);
  }
}

function startScholarshipViewCleanupJob() {
  // 3:30 mỗi ngày, sau job tắt học bổng quá hạn 3:00
  cron.schedule('30 3 * * *', runScholarshipViewCleanup, { timezone: TIMEZONE });
  console.info('[ViewCleanup] Cron đã đăng ký: xóa lượt xem cũ hơn 30 ngày lúc 3:30');
}

export { startScholarshipViewCleanupJob, runScholarshipViewCleanup };
