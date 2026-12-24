// Số theo dõi tối đa mỗi người (theo dõi đang tắt vẫn tính): trần cứng (trigger migration 017) và mặc định
const ALERT_MAX_PER_USER = 5;
// Người dùng tự chọn giới hạn trong các nấc này (profiles.alert_limit, migration 032)
const ALERT_LIMIT_OPTIONS = Object.freeze([1, 3, 5]);
// Số học bổng mới tối đa mỗi theo dõi được báo trong một tuần (từ 0h thứ Hai, giờ VN)
const ALERT_WEEKLY_LIMIT = 10;
// Các tiêu chí theo dõi được: đúng bộ lọc trang chủ
const ALERT_FILTER_KEYS = ['search', 'country', 'degree', 'language', 'coverage', 'field', 'min_gpa', 'min_ielts', 'amount_min'];
// Số id mỗi lần .in(): id nằm trên URL, dài quá PostgREST từ chối
const ALERT_ID_CHUNK = 50;
// Độ dài tối đa mỗi tiêu chí chữ: ngắn hơn trang chủ để URL truy vấn và index jsonb không vượt giới hạn
const ALERT_TEXT_MAX = 100;
// HTTP status cho biết chính truy vấn bị từ chối (gửi lại vẫn vậy); còn lại coi là lỗi tạm thời
const ALERT_FILTER_ERROR_STATUSES = [400, 413, 414, 422, 431];
// Thiếu cột / quan hệ (Postgres lớp 42, PostgREST 2xx) cũng trả 400 nhưng do DB chưa khớp code, không do bộ lọc
const ALERT_SCHEMA_ERROR = /^(?:42|PGRST2)/;
// Số thông báo mỗi câu ghi
const ALERT_INSERT_CHUNK = 500;

export {
  ALERT_MAX_PER_USER, ALERT_LIMIT_OPTIONS, ALERT_WEEKLY_LIMIT, ALERT_FILTER_KEYS, ALERT_ID_CHUNK, ALERT_TEXT_MAX, ALERT_INSERT_CHUNK,
  ALERT_FILTER_ERROR_STATUSES, ALERT_SCHEMA_ERROR,
};
