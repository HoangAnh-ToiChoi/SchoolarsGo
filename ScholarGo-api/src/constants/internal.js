// Route nội bộ cho laptop chatbot (/internal/scholarships/changes)

const SCHOLARSHIP_CHANGES_DEFAULT_LIMIT = 500;
const SCHOLARSHIP_CHANGES_MAX_LIMIT = 1000;

// Cột công khai, cùng thứ tự với ScholarGo-api/scripts/exportScholarships.js (kế hoạch Phần 1, T5): không cột nào chứa dữ liệu người dùng
const SCHOLARSHIP_TEXT_COLUMNS = Object.freeze([
  'id', 'slug', 'title', 'provider', 'country', 'university', 'degree', 'field_of_study', 'currency', 'coverage',
  'intake', 'language', 'summary', 'eligibility', 'requirements', 'benefits', 'application_url', 'source_url',
]);
const SCHOLARSHIP_NUMBER_COLUMNS = Object.freeze(['amount', 'min_gpa', 'min_ielts']);
const SCHOLARSHIP_EXPORT_COLUMNS = Object.freeze([
  ...SCHOLARSHIP_TEXT_COLUMNS, ...SCHOLARSHIP_NUMBER_COLUMNS, 'deadline', 'is_active', 'admin_locked_at', 'updated_at',
]);

export {
  SCHOLARSHIP_CHANGES_DEFAULT_LIMIT,
  SCHOLARSHIP_CHANGES_MAX_LIMIT,
  SCHOLARSHIP_TEXT_COLUMNS,
  SCHOLARSHIP_NUMBER_COLUMNS,
  SCHOLARSHIP_EXPORT_COLUMNS,
};
