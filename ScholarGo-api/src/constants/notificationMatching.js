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
// Mỗi đợt vắng tối đa hai mail: khi vắng đủ 3 ngày và khi vắng đủ 14 ngày. Giữa hai mail cách nhau ít nhất 7 ngày
const COMEBACK_AFTER_DAYS = 3;
const COMEBACK_SECOND_AFTER_DAYS = 14;
// Vắng quá bấy nhiêu ngày thì thôi hẳn, tới khi họ quay lại
const COMEBACK_STOP_AFTER_DAYS = 30;
const COMEBACK_GAP_DAYS = 7;
const COMEBACK_MAX_SCHOLARSHIPS = 3;
// Chỉ mời học bổng còn ít nhất bấy nhiêu ngày tới hạn, để người dùng kịp làm hồ sơ (chưa rõ hạn thì vẫn mời)
const COMEBACK_MIN_DAYS_LEFT = 7;
// Đã ghi chuông mà chưa xếp được mail (lỗi giữa chừng) thì các lượt sau gửi bù trong bấy nhiêu ngày
const COMEBACK_RESEND_DAYS = 2;
// Luật 10 tiêu chí (comebackMatch.service): đủ 5 mục thì thói quen khớp ít nhất 3 VÀ hồ sơ khớp ít nhất 2
const COMEBACK_HABIT_MIN = 3;
const COMEBACK_PROFILE_MIN = 2;
// Học bổng trống ngành / nước thì bỏ qua mục đó, nhưng vẫn phải khớp ít nhất bấy nhiêu thói quen
const COMEBACK_HABIT_FLOOR = 2;
// Hai ngành coi là một khi giống từ mức này (0–1): chỉ chung chữ "science" thì chưa đủ
const COMEBACK_FIELD_SIMILARITY = 0.5;
// Cụm ngắn hơn mức này ("it", "c") dễ trùng nhầm trong câu
const COMEBACK_PHRASE_MIN_LENGTH = 3;
// Tổng điểm hành vi tối thiểu trong 30 ngày trước lúc rời web (phai theo thời gian, nhưng không phai thêm trong lúc vắng). Người quan tâm thật thì vượt mốc này;
// người chỉ xem giúp bạn thường dừng ở 3–4 lượt xem nên không bị gửi mail
const COMEBACK_MIN_POINTS = 5;
// Số người xét mỗi lượt (vừa nghỉ gần nhất trước) và số người chấm cùng lúc
const COMEBACK_MAX_USERS = 200;
const COMEBACK_CONCURRENCY = 5;

export {
  MATCH_LEVEL, NOTIFY_WEEKLY_BUDGET,
  PROFILE_MATCH_THRESHOLD, PROFILE_MATCH_WEEKLY_LIMIT, PROFILE_MATCH_MAX_PROFILES, PROFILE_MATCH_CONCURRENCY,
  PROFILE_MATCH_PROFILE_COLUMNS, PROFILE_MATCH_SCHOLARSHIP_COLUMNS,
  COMEBACK_AFTER_DAYS, COMEBACK_SECOND_AFTER_DAYS, COMEBACK_STOP_AFTER_DAYS, COMEBACK_GAP_DAYS, COMEBACK_MAX_SCHOLARSHIPS, COMEBACK_MIN_POINTS,
  COMEBACK_MIN_DAYS_LEFT, COMEBACK_RESEND_DAYS,
  COMEBACK_HABIT_MIN, COMEBACK_HABIT_FLOOR, COMEBACK_PROFILE_MIN, COMEBACK_FIELD_SIMILARITY, COMEBACK_PHRASE_MIN_LENGTH,
  COMEBACK_MAX_USERS, COMEBACK_CONCURRENCY,
};
