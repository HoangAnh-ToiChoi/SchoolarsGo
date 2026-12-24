import weeklyDigestService from '~/services/weeklyDigest.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

/** Xếp email tóm tắt học bổng mới trong tuần vào hàng đợi (worker mỗi phút gửi). Lỗi chỉ ghi log: lượt sau làm lại. */
async function runWeeklyDigest() {
  try {
    const { users, queued } = await weeklyDigestService.sendWeeklyDigest();
    console.info(`[Digest] Đã xét ${users} người, xếp ${queued} email vào hàng đợi`);
  } catch (e) {
    console.error('[Digest] Lỗi khi gửi email tóm tắt:', e.message);
  }
}

function startWeeklyDigestJob() {
  // 8:00 sáng thứ Hai giờ VN: đầu tuần, sau lượt kéo học bổng Chủ nhật 2:00
  scheduleVn('0 8 * * 1', runWeeklyDigest);
}

export { startWeeklyDigestJob, runWeeklyDigest };
