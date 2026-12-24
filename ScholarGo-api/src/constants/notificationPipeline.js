// Luồng thông báo học bổng mới (services/notificationPipeline.service.js; docs/notifications/spec.md)

// Ngân sách: mỗi người tối đa 10 thông báo "học bổng mới" mỗi tuần (từ 0h thứ Hai giờ VN), tính chung mức 1, 2, 3
const NOTIFY_WEEKLY_BUDGET = 10;
// Mô phỏng (trang admin): số học bổng thật đang mở đưa qua luồng như thể vừa được thêm
const SIMULATION_CANDIDATE_LIMIT = 50;
// Mô phỏng nhắc hạn: tua tới 1 ngày trước hạn (mốc nhắc gần nhất)
const SIMULATION_DAYS_BEFORE_DEADLINE = 1;
// Các nút mô phỏng ở trang admin (routes/jobs.routes.js)
const SIMULATION_JOB = Object.freeze({
  NEW_SCHOLARSHIPS: 'simulateNewScholarships',
  DEADLINE: 'simulateDeadline',
  DIGEST: 'simulateDigest',
  FLUSH_OUTBOX: 'flushOutbox',
});
// Vì sao một lượt mô phỏng không tạo được gì: FE admin hiện câu tương ứng
const SIMULATION_SKIP = Object.freeze({ NO_SAVED: 'no_saved', NO_NEW: 'no_new', EMPTY: 'empty' });

export { NOTIFY_WEEKLY_BUDGET, SIMULATION_CANDIDATE_LIMIT, SIMULATION_DAYS_BEFORE_DEADLINE, SIMULATION_JOB, SIMULATION_SKIP };
