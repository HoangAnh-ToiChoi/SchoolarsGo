// Mỗi job ứng với một route POST /api/jobs/<job> của ScholarGo-api.
// Ba job đầu là nút "Chạy ngay" ở trang Thông báo (bản demo cho riêng admin đang bấm). ALL chạy lần lượt cả ba, tóm tắt
// tuần đứng cuối để gom được học bổng vừa báo. INGESTION là nút ở trang Kéo học bổng: lượt kéo thật nên không nằm trong ALL
const ADMIN_JOB = Object.freeze({
  DEADLINE_REMINDERS: 'deadlineReminders',
  SCHOLARSHIP_ALERTS: 'scholarshipAlerts',
  DIGEST_PREVIEW: 'digestPreview',
  ALL: 'all',
  INGESTION: 'ingestion',
});
const ADMIN_JOBS = Object.freeze(Object.values(ADMIN_JOB));
const ALL_JOB_STEPS = Object.freeze([ADMIN_JOB.DEADLINE_REMINDERS, ADMIN_JOB.SCHOLARSHIP_ALERTS, ADMIN_JOB.DIGEST_PREVIEW]);

// Tên ghi vào nhật ký admin
const ADMIN_JOB_LABEL = Object.freeze({
  [ADMIN_JOB.DEADLINE_REMINDERS]: 'Nhắc hạn',
  [ADMIN_JOB.SCHOLARSHIP_ALERTS]: 'Báo học bổng mới (mức 1 + 2)',
  [ADMIN_JOB.DIGEST_PREVIEW]: 'Gửi thử email tóm tắt',
  [ADMIN_JOB.ALL]: 'Chạy cả 3',
  [ADMIN_JOB.INGESTION]: 'Kéo học bổng',
});

// Phải trùng ScholarGo-api/src/constants/job.js
const JOB_KEY_HEADER = 'x-job-key';
// Báo học bổng mới có gọi AI chấm hồ sơ, gửi mail đợi Brevo: cho rộng hơn request thường
const JOB_TIMEOUT_MS = 60_000;

export { ADMIN_JOB, ADMIN_JOBS, ALL_JOB_STEPS, ADMIN_JOB_LABEL, JOB_KEY_HEADER, JOB_TIMEOUT_MS };
