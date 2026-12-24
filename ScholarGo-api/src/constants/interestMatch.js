// Thông báo mức 3 "Có thể bạn quan tâm": học bổng mới hợp thói quen xem (services/interestMatch.service.js)

// Số thông báo mức 3 tối đa mỗi người mỗi tuần (nằm trong ngân sách chung NOTIFY_WEEKLY_BUDGET)
const INTEREST_WEEKLY_LIMIT = 3;
// Điểm tối thiểu (0–1, bộ chấm của trang "Dành cho bạn"): trang Khám phá nhận điểm thấp được, thông báo thì phải chắc
const INTEREST_MIN_SCORE = 0.6;
// Tổng điểm hành vi dương tối thiểu trong 30 ngày: người mới chưa đủ dữ liệu thì không đoán bừa (cold start)
const INTEREST_MIN_POINTS = 10;
// Số người được xét mỗi lượt (người có hành vi gần nhất trước)
const INTEREST_MAX_USERS = 200;
// Số người chấm cùng lúc (mỗi người đọc DB vài truy vấn)
const INTEREST_CONCURRENCY = 5;

export { INTEREST_WEEKLY_LIMIT, INTEREST_MIN_SCORE, INTEREST_MIN_POINTS, INTEREST_MAX_USERS, INTEREST_CONCURRENCY };
