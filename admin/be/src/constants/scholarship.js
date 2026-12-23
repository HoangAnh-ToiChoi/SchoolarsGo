const DEGREES = Object.freeze(['Bachelor', 'Master', 'PhD', 'Any']);

// Bậc học do admin nhập là đã xác nhận (ScholarGo-api/src/constants/recommend.js tin nguồn này)
const ADMIN_DEGREE_SOURCE = 'admin';

const MAX_AMOUNT = 9999999999.99; // cột DECIMAL(12,2)
const MAX_LONG_TEXT = 5000;
const MAX_AGE_MIN = 10; // khớp CHECK của migration 008
const MAX_AGE_MAX = 100;
const MAX_NATIONALITIES = 50;
const NATIONALITY_PATTERN = /^[A-Za-z]{2}$/;

// Cột admin được ghi. Tên cột ghép vào câu SQL (tên cột không truyền bằng $1 được) nên model kiểm lại theo danh sách này,
// kể cả khi zod đã lọc: đây là lớp chặn SQL injection thứ hai
const WRITABLE_COLUMNS = Object.freeze([
  'title', 'provider', 'country', 'degree', 'degree_source', 'field_of_study', 'amount', 'deadline', 'language', 'coverage',
  'summary', 'requirements', 'min_gpa', 'min_ielts', 'eligible_nationalities', 'max_age', 'is_featured', 'is_active',
]);

const SCHOLARSHIP_STATUS = Object.freeze(['open', 'expired', 'hidden']);

export {
  DEGREES, ADMIN_DEGREE_SOURCE, MAX_AMOUNT, MAX_LONG_TEXT, MAX_AGE_MIN, MAX_AGE_MAX, MAX_NATIONALITIES,
  NATIONALITY_PATTERN, WRITABLE_COLUMNS, SCHOLARSHIP_STATUS,
};
