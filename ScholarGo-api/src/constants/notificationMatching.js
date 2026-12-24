// Ngưỡng và giới hạn của ba mức gợi ý học bổng (services/notification/)

// Mức của thông báo new_match (cột notifications.match_level): 1 khớp bộ lọc, 2 hợp hồ sơ, 3 "Có thể bạn quan tâm"
const MATCH_LEVEL = Object.freeze({ FILTER: 1, PROFILE: 2, INTEREST: 3 });

// ----- Lượt Chủ nhật (mức 1 + 2) -----
// Mỗi người tối đa 10 học bổng mới mỗi tuần (từ 0h thứ Hai, giờ VN), tính chung hai mức
const NOTIFY_WEEKLY_BUDGET = 10;

// Điểm AI tối thiểu của mức 2. Là điểm để XẾP HẠNG, không phải phần trăm hợp; tạm 0.35 tới khi task A6 (AI) có số liệu
const PROFILE_MATCH_THRESHOLD = 0.35;
// Mức 2 tối đa 5 mỗi tuần, nằm trong trần 10 ở trên
const PROFILE_MATCH_WEEKLY_LIMIT = 5;
// Số hồ sơ xét mỗi lượt (lâu chưa xét trước) và số hồ sơ gọi AI cùng lúc: không dồn hàng trăm request vào dịch vụ AI
const PROFILE_MATCH_MAX_PROFILES = 500;
const PROFILE_MATCH_CONCURRENCY = 5;
// Cột hồ sơ cần cho xét điều kiện + dựng request /v1/rank (không có tên, email)
const PROFILE_MATCH_PROFILE_COLUMNS =
  'user_id, gpa, english_level, certificates, target_degree, nationality, birth_year, ' +
  'current_degree, major, target_major, target_country, target_intake, experience, bio';
// Cột học bổng cần cho xét điều kiện + text gửi AI
const PROFILE_MATCH_SCHOLARSHIP_COLUMNS =
  'id, title, summary, field_of_study, degree, degree_source, min_gpa, min_ielts, eligible_nationalities, max_age';

// ----- Mail mời quay lại (mức 3) -----
// Không hoạt động đủ 3 ngày thì gửi; giữa hai mail cách nhau ít nhất 7 ngày
const COMEBACK_AFTER_DAYS = 3;
const COMEBACK_GAP_DAYS = 7;
const COMEBACK_MAX_SCHOLARSHIPS = 3;
// Điểm tối thiểu (0–1, bộ điểm của trang "Dành cho bạn"): trang Khám phá nhận điểm thấp được, gửi mail thì phải chắc
const COMEBACK_MIN_SCORE = 0.6;
// Tổng điểm hành vi tối thiểu trong 30 ngày: người mới chưa đủ dữ liệu thì không đoán bừa
const COMEBACK_MIN_POINTS = 10;
// Số người xét mỗi lượt (vừa nghỉ gần nhất trước) và số người chấm cùng lúc
const COMEBACK_MAX_USERS = 200;
const COMEBACK_CONCURRENCY = 5;

export {
  MATCH_LEVEL, NOTIFY_WEEKLY_BUDGET,
  PROFILE_MATCH_THRESHOLD, PROFILE_MATCH_WEEKLY_LIMIT, PROFILE_MATCH_MAX_PROFILES, PROFILE_MATCH_CONCURRENCY,
  PROFILE_MATCH_PROFILE_COLUMNS, PROFILE_MATCH_SCHOLARSHIP_COLUMNS,
  COMEBACK_AFTER_DAYS, COMEBACK_GAP_DAYS, COMEBACK_MAX_SCHOLARSHIPS, COMEBACK_MIN_SCORE, COMEBACK_MIN_POINTS,
  COMEBACK_MAX_USERS, COMEBACK_CONCURRENCY,
};
