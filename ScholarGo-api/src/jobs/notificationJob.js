import notificationService from '~/services/notification.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

/** Tạo nhắc hạn cho mọi người dùng và gửi mail cho ai chọn "Mail ngay". Chạy lại cùng ngày không tạo trùng. */
async function runDeadlineReminders() {
  try {
    const count = await notificationService.generateDeadlineReminders({ deliver: true });
    console.info(`[Notification] Đã xét ${count} nhắc hạn (bản ghi trùng tự bỏ qua)`);
  } catch (e) {
    console.error('[Notification] Lỗi khi tạo nhắc hạn:', e.message);
  }
}

function startNotificationJob() {
  // 7:00 sáng mỗi ngày: sinh viên mở web buổi sáng là thấy nhắc hạn mới
  scheduleVn('0 7 * * *', runDeadlineReminders);
}

export { startNotificationJob, runDeadlineReminders };
