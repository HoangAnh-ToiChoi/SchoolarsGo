import { CRON_TASK } from '~/constants/job.js';
import { runAbandonedUserCleanup, runMailCleanup, runNotificationCleanup } from './dataCleanupJob.js';
import { drainMailQueue, runComeback, runDeadlineReminders, runNewScholarships } from './notificationJobs.js';
import { deactivateExpiredJob, deleteOldSessionsJob } from './scholarshipScraper.js';
import { runScholarshipViewCleanup } from './scholarshipViewCleanupJob.js';

// Cùng các hàm mà lịch trong server gọi, gom theo từng lượt của GitHub Actions. Thứ tự trong mảng là thứ tự chạy
const TASK_STEPS = Object.freeze({
  [CRON_TASK.DEADLINE]: [runDeadlineReminders],
  [CRON_TASK.SUNDAY]: [runNewScholarships, runComeback, drainMailQueue],
  [CRON_TASK.COMEBACK]: [runComeback, drainMailQueue],
  [CRON_TASK.CLEANUP]: [
    deactivateExpiredJob, deleteOldSessionsJob, runScholarshipViewCleanup,
    runMailCleanup, runNotificationCleanup, runAbandonedUserCleanup,
  ],
  [CRON_TASK.MAIL_QUEUE]: [drainMailQueue],
});

/** Chạy lần lượt mọi bước, một bước lỗi không chặn bước sau. Trả tên các bước lỗi (rỗng là xong hết). */
async function runCronTask(task) {
  const failed = [];
  for (const step of TASK_STEPS[task]) {
    const ok = await step();
    if (!ok) failed.push(step.name);
  }
  return failed;
}

export { runCronTask };
