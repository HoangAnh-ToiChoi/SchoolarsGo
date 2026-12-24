// Thông báo mức 2: học bổng mới hợp hồ sơ (profileMatch.service, profileMatch.model)

// Điểm AI tối thiểu để báo. Tạm 0.35 tới khi task A6 (AI) chọn ngưỡng có số liệu
const PROFILE_MATCH_THRESHOLD = 0.35;
// Số thông báo mức 2 tối đa mỗi người mỗi tuần (từ 0h thứ Hai, giờ VN), tách riêng lượt của theo dõi mức 1
const PROFILE_MATCH_WEEKLY_LIMIT = 5;
// Số hồ sơ đã bật xét trong một lượt (lâu chưa xét trước, xoay vòng theo last_matched_at): chặn số request AI mỗi lượt
const PROFILE_MATCH_MAX_PROFILES = 500;
// Số hồ sơ gọi AI cùng lúc: không dồn hàng trăm request vào dịch vụ AI một lúc
const PROFILE_MATCH_CONCURRENCY = 5;
// Mức của thông báo new_match (cột notifications.match_level): 1 bộ lọc, 2 hồ sơ (migration 023), 3 thói quen xem (033)
const MATCH_LEVEL = Object.freeze({ FILTER: 1, PROFILE: 2, INTEREST: 3 });

// Cột hồ sơ cần cho xét điều kiện + dựng request /v1/rank (không có tên, email)
const PROFILE_MATCH_PROFILE_COLUMNS =
  'user_id, gpa, english_level, certificates, target_degree, nationality, birth_year, ' +
  'current_degree, major, target_major, target_country, target_intake, experience, bio';
// Cột học bổng cần cho xét điều kiện + text gửi AI
const PROFILE_MATCH_SCHOLARSHIP_COLUMNS =
  'id, title, summary, field_of_study, degree, degree_source, min_gpa, min_ielts, eligible_nationalities, max_age';

export {
  PROFILE_MATCH_THRESHOLD, PROFILE_MATCH_WEEKLY_LIMIT, PROFILE_MATCH_MAX_PROFILES, PROFILE_MATCH_CONCURRENCY, MATCH_LEVEL,
  PROFILE_MATCH_PROFILE_COLUMNS, PROFILE_MATCH_SCHOLARSHIP_COLUMNS,
};
