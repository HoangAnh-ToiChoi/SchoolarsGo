// Mỗi job ứng với một route POST /api/jobs/<job> của ScholarGo-api (phải trùng SIMULATION_JOB ở
// ScholarGo-api/src/constants/notificationPipeline.js). Ba mô phỏng đầu chạy code thật cho riêng admin đang bấm.
// ALL chạy lần lượt cả ba, tóm tắt tuần đứng cuối để gom được học bổng vừa báo. FLUSH_OUTBOX gửi hàng đợi mail ngay.
// INGESTION là nút ở trang Kéo học bổng: lượt kéo thật nên không nằm trong ALL
const ADMIN_JOB = Object.freeze({
  NEW_SCHOLARSHIPS: 'simulateNewScholarships',
  DEADLINE: 'simulateDeadline',
  DIGEST: 'simulateDigest',
  FLUSH_OUTBOX: 'flushOutbox',
  ALL: 'all',
  INGESTION: 'ingestion',
});
const ADMIN_JOBS = Object.freeze(Object.values(ADMIN_JOB));
const ALL_JOB_STEPS = Object.freeze([ADMIN_JOB.NEW_SCHOLARSHIPS, ADMIN_JOB.DEADLINE, ADMIN_JOB.DIGEST]);

// Tên ghi vào nhật ký admin
const ADMIN_JOB_LABEL = Object.freeze({
  [ADMIN_JOB.NEW_SCHOLARSHIPS]: 'Mô phỏng: học bổng mới (mức 1 + 2 + 3)',
  [ADMIN_JOB.DEADLINE]: 'Mô phỏng: tua tới 1 ngày trước hạn',
  [ADMIN_JOB.DIGEST]: 'Mô phỏng: mail tóm tắt tuần',
  [ADMIN_JOB.FLUSH_OUTBOX]: 'Gửi hàng đợi mail ngay',
  [ADMIN_JOB.ALL]: 'Mô phỏng cả 3',
  [ADMIN_JOB.INGESTION]: 'Kéo học bổng',
});

// Phải trùng ScholarGo-api/src/constants/job.js
const JOB_KEY_HEADER = 'x-job-key';
// Học bổng mới có gọi AI chấm hồ sơ và chấm thói quen nhiều người, gửi mail đợi Brevo: cho rộng hơn request thường
const JOB_TIMEOUT_MS = 60_000;

export { ADMIN_JOB, ADMIN_JOBS, ALL_JOB_STEPS, ADMIN_JOB_LABEL, JOB_KEY_HEADER, JOB_TIMEOUT_MS };
