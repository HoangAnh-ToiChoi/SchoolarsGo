import { DEADLINE_MAIL_TIME, OUTBOX_DRAIN_MAX_BATCHES } from '~/constants/notificationMail.js';
import comebackService from '~/services/notification/comeback.service.js';
import deadlineReminderService from '~/services/notification/deadlineReminder.service.js';
import mailService from '~/services/notification/mail.service.js';
import newScholarshipService from '~/services/notification/newScholarship.service.js';
import { vnToday } from '~/utils/deadline.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

// Mọi lịch của thông báo ở một chỗ. Lỗi chỉ ghi log: các service đều chạy lại được mà không báo trùng.
// Trả true / false để lượt gọi từ GitHub Actions biết bước nào lỗi (jobs/cronTasks.js)

async function runDeadlineReminders() {
  try {
    const sendAt = new Date(`${vnToday()}T${DEADLINE_MAIL_TIME}`);
    const { created, mailed } = await deadlineReminderService.run({ sendAt });
    console.info(`[Notification] Nhắc hạn: ${created} thông báo mới, ${mailed} mail hẹn gửi 8:00`);
    return true;
  } catch (e) {
    console.error('[Notification] Lỗi khi nhắc hạn:', e.message);
    return false;
  }
}

async function runNewScholarships() {
  try {
    const { checked, filter, profile, mailed, aiFailed } = await newScholarshipService.run();
    console.info(`[Notification] Xét ${checked} học bổng mới: ${filter} khớp bộ lọc, ${profile} hợp hồ sơ, ${mailed} mail`);
    if (aiFailed) console.warn('[Notification] Dịch vụ AI lỗi giữa chừng: tuần này thiếu gợi ý hợp hồ sơ');
    return true;
  } catch (e) {
    console.error('[Notification] Lỗi khi báo học bổng mới:', e.message);
    return false;
  }
}

async function runComeback() {
  try {
    const { checked, created, mailed } = await comebackService.run();
    console.info(`[Notification] Mời quay lại: xét ${checked} người, ${created} gợi ý, ${mailed} mail`);
    return true;
  } catch (e) {
    console.error('[Notification] Lỗi khi mời quay lại:', e.message);
    return false;
  }
}

// Chạy mỗi phút nên chỉ ghi log khi có mail bỏ hẳn
async function runMailQueue() {
  try {
    const { failed } = await mailService.sendQueued();
    if (failed > 0) console.warn(`[Outbox] ${failed} mail lỗi quá số lần thử, xem Nhật ký gửi ở trang admin`);
  } catch (e) {
    console.error('[Outbox] Lỗi khi gửi hàng đợi mail:', e.message);
  }
}

// GitHub Actions không gọi được mỗi phút nên một lượt gửi hết mail đến hạn, không chỉ một lô
async function drainMailQueue() {
  try {
    for (let batch = 0; batch < OUTBOX_DRAIN_MAX_BATCHES; batch += 1) {
      const { claimed } = await mailService.sendQueued();
      if (claimed === 0) break;
    }
    return true;
  } catch (e) {
    console.error('[Outbox] Lỗi khi gửi hết hàng đợi mail:', e.message);
    return false;
  }
}

// Chủ nhật báo học bổng mới xong mới tới mời quay lại: cùng một học bổng thì mức 1, 2 được ưu tiên
async function runSundayMorning() {
  await runNewScholarships();
  await runComeback();
}

function startNotificationJobs() {
  scheduleVn('0 2 * * *', runDeadlineReminders); // 2:00 mỗi ngày kiểm tra, mail gửi lúc 8:00
  scheduleVn('0 8 * * 0', runSundayMorning); // 8:00 Chủ nhật, sau lượt kéo học bổng 2:00
  scheduleVn('0 8 * * 1-6', runComeback); // 8:00 các ngày còn lại
  scheduleVn('* * * * *', runMailQueue); // mỗi phút
}

export { startNotificationJobs, runDeadlineReminders, runNewScholarships, runComeback, runMailQueue, drainMailQueue };
