// Mô phỏng ở trang admin (services/notification/simulation.service.js; docs/notifications/spec.md)

// Số học bổng đang mở đưa qua luồng Chủ nhật như thể vừa được thêm
const SIMULATION_CANDIDATE_LIMIT = 50;
// Nhắc hạn: tua tới 1 ngày trước hạn (mốc nhắc gần nhất)
const SIMULATION_DAYS_BEFORE_DEADLINE = 1;
// Mời quay lại: không học bổng nào đạt COMEBACK_MIN_SCORE thì mô phỏng lấy các học bổng điểm cao nhất từ mức này trở lên,
// để bấm là thấy mail. Job thật vẫn theo COMEBACK_MIN_SCORE
const SIMULATION_COMEBACK_MIN_SCORE = 0.05;
// Luồng thật không ra mail nào thì bốc ngẫu nhiên bấy nhiêu học bổng đang mở để gửi mail thử
const SIMULATION_SAMPLE_SIZE = 5;
// Các nút ở trang admin, cũng là đường dẫn /api/jobs/<job> (phải trùng ADMIN_JOB ở admin/be/src/constants/job.js)
const SIMULATION_JOB = Object.freeze({
  SUNDAY: 'simulateSunday',
  DEADLINE: 'simulateDeadline',
  COMEBACK: 'simulateComeback',
  FLUSH_OUTBOX: 'flushOutbox',
});
// Vì sao một lượt mô phỏng không tạo được gì: FE admin hiện câu tương ứng
const SIMULATION_SKIP = Object.freeze({
  CHANNEL_OFF: 'channel_off', // đã tắt loại thông báo này
  NO_ALERT: 'no_alert', // chưa bật bộ lọc theo dõi nào
  NO_CONSENT: 'no_consent', // chưa đồng ý cho AI đọc hồ sơ
  AI_OFF: 'ai_off', // dịch vụ AI chưa cấu hình
  AI_ERROR: 'ai_error', // dịch vụ AI đang lỗi hoặc đang ngủ
  BUDGET: 'budget', // đã đủ số thông báo của tuần này
  NO_MATCH: 'no_match', // có xét nhưng không học bổng nào đạt
  NO_NEW: 'no_new', // mọi học bổng đang mở đều đã báo rồi
  NO_SAVED: 'no_saved', // chưa lưu học bổng / đơn nháp nào còn hạn
  ALREADY: 'already', // mốc này đã nhắc rồi
  FEW_POINTS: 'few_points', // chưa đủ điểm hành vi
});

export {
  SIMULATION_CANDIDATE_LIMIT, SIMULATION_DAYS_BEFORE_DEADLINE, SIMULATION_COMEBACK_MIN_SCORE, SIMULATION_SAMPLE_SIZE,
  SIMULATION_JOB, SIMULATION_SKIP,
};
