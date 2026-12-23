import weeklyDigestService from '~/services/weeklyDigest.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

/** Gửi email tóm tắt học bổng mới trong tuần. Lỗi chỉ ghi log: thông báo chưa đánh dấu nên lượt sau gửi lại. */
async function runWeeklyDigest() {
  try {
    const { users, sent } = await weeklyDigestService.sendWeeklyDigest();
    console.info(`[Digest] Đã xét ${users} người, gửi ${sent} email`);
  } catch (e) {
    console.error('[Digest] Lỗi khi gửi email tóm tắt:', e.message);
  }
}

function startWeeklyDigestJob() {
  // 8:00 sáng thứ Hai giờ VN: đầu tuần, sau lượt kéo học bổng Chủ nhật 2:00
  scheduleVn('0 8 * * 1', runWeeklyDigest);
}

export { startWeeklyDigestJob, runWeeklyDigest };
