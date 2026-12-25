// Mỗi job ứng với một route POST /api/jobs/<job> của ScholarGo-api (phải trùng SIMULATION_JOB ở
// ScholarGo-api/src/constants/notificationSimulation.js). Ba mô phỏng đầu là ba luồng thông báo thật, chạy cho riêng admin đang bấm.
// ALL chạy lần lượt cả ba. FLUSH_OUTBOX gửi hàng đợi mail ngay.
// INGESTION là nút ở trang Kéo học bổng: lượt kéo thật nên không nằm trong ALL
const ADMIN_JOB = Object.freeze({
  SUNDAY: 'simulateSunday',
  DEADLINE: 'simulateDeadline',
  COMEBACK: 'simulateComeback',
  FLUSH_OUTBOX: 'flushOutbox',
  ALL: 'all',
  INGESTION: 'ingestion',
});
const ADMIN_JOBS = Object.freeze(Object.values(ADMIN_JOB));
const ALL_JOB_STEPS = Object.freeze([ADMIN_JOB.SUNDAY, ADMIN_JOB.DEADLINE, ADMIN_JOB.COMEBACK]);

// Một bước của ALL bị lỗi; FE admin hiện câu tương ứng (SKIP_TEXT ở admin/fe pages/notifications/constants)
const JOB_STEP_FAILED = 'failed';

// Tên ghi vào nhật ký admin
const ADMIN_JOB_LABEL = Object.freeze({
  [ADMIN_JOB.SUNDAY]: 'Mô phỏng: báo học bổng mới Chủ nhật (mức 1 + 2)',
  [ADMIN_JOB.DEADLINE]: 'Mô phỏng: nhắc hạn, tua tới 1 ngày trước hạn',
  [ADMIN_JOB.COMEBACK]: 'Mô phỏng: nghỉ 3 ngày, mời quay lại (mức 3)',
  [ADMIN_JOB.FLUSH_OUTBOX]: 'Gửi hàng đợi mail ngay',
  [ADMIN_JOB.ALL]: 'Mô phỏng cả 3',
  [ADMIN_JOB.INGESTION]: 'Kéo học bổng',
});

// Phải trùng ScholarGo-api/src/constants/job.js
const JOB_KEY_HEADER = 'x-job-key';
// Báo Chủ nhật gọi AI chấm hồ sơ, gửi hàng đợi thì đợi Brevo: cho rộng hơn request thường
const JOB_TIMEOUT_MS = 60_000;

export { ADMIN_JOB, ADMIN_JOBS, ALL_JOB_STEPS, ADMIN_JOB_LABEL, JOB_STEP_FAILED, JOB_KEY_HEADER, JOB_TIMEOUT_MS };
