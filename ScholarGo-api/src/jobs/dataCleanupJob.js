import cleanupService from '~/services/cleanup/cleanup.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

// Lỗi chỉ ghi log, đêm sau xóa bù. Trả true / false để lượt gọi từ GitHub Actions biết bước nào lỗi (jobs/cronTasks.js)

async function runMailCleanup() {
  try {
    const removed = await cleanupService.removeOldMails();
    console.info(`[Cleanup] Đã xóa ${removed} mail cũ`);
    return true;
  } catch (e) {
    console.error('[Cleanup] Lỗi khi xóa mail cũ:', e.message);
    return false;
  }
}

async function runNotificationCleanup() {
  try {
    const removed = await cleanupService.removeOldNotifications();
    console.info(`[Cleanup] Đã xóa ${removed} thông báo cũ`);
    return true;
  } catch (e) {
    console.error('[Cleanup] Lỗi khi xóa thông báo cũ:', e.message);
    return false;
  }
}

async function runAbandonedUserCleanup() {
  try {
    const disabled = await cleanupService.disableAbandonedUsers();
    console.info(`[Cleanup] Đã vô hiệu hóa ${disabled} tài khoản bỏ dở`);
    return true;
  } catch (e) {
    console.error('[Cleanup] Lỗi khi vô hiệu hóa tài khoản bỏ dở:', e.message);
    return false;
  }
}

function startDataCleanupJob() {
  // 3:40 mỗi ngày, sau job tắt học bổng quá hạn 3:00
  scheduleVn('40 3 * * *', runMailCleanup);
  scheduleVn('40 3 * * *', runNotificationCleanup);
  scheduleVn('40 3 * * *', runAbandonedUserCleanup);
}

export { startDataCleanupJob, runMailCleanup, runNotificationCleanup, runAbandonedUserCleanup };
