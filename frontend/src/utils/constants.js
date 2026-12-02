// Các constants dùng chung trong app
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// Khớp PASSWORD_MIN_LENGTH ở backend (constants/auth.js)
export const PASSWORD_MIN_LENGTH = 8;

// Supabase Realtime: chỉ nhận tín hiệu "có thay đổi" (không mang dữ liệu). Thiếu cấu hình hoặc bản demo thì tắt,
// chuông vẫn tự làm mới theo chu kỳ. Khóa anon/publishable là khóa công khai, được phép nằm trong bundle.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const REALTIME_SCHOLARSHIPS = { topic: 'scholarships', event: 'inserted' };
export const REALTIME_NOTIFICATION_EVENT = 'notification';

// Loại thông báo trên chuông
export const NOTIFICATION_TYPE = { deadline: 'deadline', newMatch: 'new_match' };

// Số theo dõi học bổng tối đa mỗi người (giống backend)
export const ALERT_MAX_PER_USER = 5;
// Độ dài tối đa mỗi tiêu chí chữ của theo dõi (giống backend)
export const ALERT_TEXT_MAX = 100;

// Pagination
export const PAGE_SIZE = 10;
export const MAX_LIMIT = 50;
// Bảng quản trị (người dùng, học bổng) tải mỗi trang 20 dòng
export const ADMIN_PAGE_SIZE = 20;
// Phân trang khi chưa có dữ liệu từ server
export const EMPTY_META = { page: 1, totalPages: 1, total: 0 };

// Document types
export const DOCUMENT_TYPES = [
  { value: 'cv', label: 'Curriculum Vitae (CV)' },
  { value: 'sop', label: 'Statement of Purpose (SOP)' },
  { value: 'transcript', label: 'Bảng điểm' },
  { value: 'recommendation_letter', label: 'Thư giới thiệu' },
  { value: 'other', label: 'Khác' },
];

// Degrees
export const DEGREES = [
  { value: 'Bachelor', label: 'Cử nhân (Bachelor)' },
  { value: 'Master', label: 'Thạc sĩ (Master)' },
  { value: 'PhD', label: 'Tiến sĩ (PhD)' },
  { value: 'Any', label: 'Tất cả' },
];

// Languages
export const LANGUAGES = [
  { value: 'English', label: 'Tiếng Anh' },
  { value: 'Vietnamese', label: 'Tiếng Việt' },
  { value: 'Korean', label: 'Tiếng Hàn' },
  { value: 'Japanese', label: 'Tiếng Nhật' },
  { value: 'Chinese', label: 'Tiếng Trung' },
  { value: 'German', label: 'Tiếng Đức' },
  { value: 'French', label: 'Tiếng Pháp' },
  { value: 'Spanish', label: 'Tiếng Tây Ban Nha' },
];

// Coverage types
export const COVERAGES = [
  { value: 'Full', label: 'Toàn phần (Full)' },
  { value: 'Partial', label: 'Bán phần (Partial)' },
  { value: 'Tuition', label: 'Học phí (Tuition)' },
  { value: 'Stipend', label: 'Sinh hoạt phí (Stipend)' },
  { value: 'Accommodation', label: 'Chỗ ở (Accommodation)' },
];

// Application statuses
export const APPLICATION_STATUSES = [
  { value: 'draft', label: 'Nháp' },
  { value: 'submitted', label: 'Đã nộp' },
  { value: 'under_review', label: 'Đang xét duyệt' },
  { value: 'interview', label: 'Phỏng vấn' },
  { value: 'accepted', label: 'Được nhận' },
  { value: 'rejected', label: 'Từ chối' },
  { value: 'withdrawn', label: 'Đã rút' },
];

// Common majors
export const COMMON_MAJORS = [
  'Computer Science',
  'Data Science',
  'Artificial Intelligence',
  'Business Administration',
  'Economics',
  'Engineering',
  'Medicine',
  'Law',
  'Psychology',
  'International Relations',
  'Environmental Science',
  'Finance',
  'Marketing',
  'Architecture',
  'Biotechnology',
];
