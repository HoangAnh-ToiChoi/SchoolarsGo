// Chạy job ngay từ trang admin (routes/jobs.routes.js). admin/be gửi khóa trong header này
const JOB_KEY_HEADER = 'x-job-key';

// Việc định kỳ do GitHub Actions gọi (POST /api/jobs/cron/<task>); tên phải trùng .github/workflows/cron.yml
const CRON_TASK = Object.freeze({
  DEADLINE: 'deadlineReminders',
  SUNDAY: 'sundayMorning',
  COMEBACK: 'comeback',
  CLEANUP: 'nightlyCleanup',
  MAIL_QUEUE: 'mailQueue',
});

export { JOB_KEY_HEADER, CRON_TASK };
