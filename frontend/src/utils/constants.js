// Các constants dùng chung trong app
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// Khớp PASSWORD_MIN_LENGTH ở backend (constants/auth.js)
export const PASSWORD_MIN_LENGTH = 8;
// Sau 3 giây chờ gửi form xác thực (đăng nhập, đăng ký, quên/đặt lại mật khẩu) thì hiện thông báo máy chủ phản hồi chậm
export const AUTH_SLOW_MS = 3000;

// Supabase Realtime: chỉ nhận tín hiệu "có thay đổi" (không mang dữ liệu). Thiếu cấu hình hoặc bản demo thì tắt,
// chuông vẫn tự làm mới theo chu kỳ. Khóa anon/publishable là khóa công khai, được phép nằm trong bundle.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
// Đăng nhập bằng Google (OAuth Client ID loại Web, không bí mật). Trống thì ẩn nút Google
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
// Thư viện Google Identity Services: phải tải từ đúng địa chỉ này, Google không cho tự lưu bản riêng
export const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';
export const REALTIME_SCHOLARSHIPS = { topic: 'scholarships', event: 'inserted' };
export const REALTIME_NOTIFICATION_EVENT = 'notification';
// Kết nối Realtime hỏng thì thử lại thưa dần: 1s, 2s, 5s, 10s, 30s, 1 phút, rồi 5 phút / lần.
// Mặc định của thư viện chỉ dừng ở 10s nên mạng chặn / cấu hình sai là thử lại mãi (~6 lần / phút)
export const REALTIME_RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10000, 30000, 60000];
export const REALTIME_RECONNECT_MAX_MS = 5 * 60 * 1000;

// Loại thông báo trên chuông
export const NOTIFICATION_TYPE = { deadline: 'deadline', newMatch: 'new_match' };
// Mức của thông báo new_match (khớp backend/src/constants/profileMatch.js: 1 = bộ lọc, 2 = hợp hồ sơ)
export const MATCH_LEVEL = Object.freeze({ filter: 1, profile: 2 });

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

// Khóa cache khối "Bạn có đủ điều kiện?" (trang chi tiết): đổi hồ sơ hoặc sửa học bổng thì làm mới
export const ELIGIBILITY_KEY = ['eligibility'];

// Mã quốc gia ISO 3166-1 alpha-2 (249 mã), giống backend/src/constants/country.js: sửa một bên thì sửa cả bên kia.
// Tên tiếng Việt lấy qua Intl.DisplayNames (utils/nationality.js), không gõ tay
const ISO_COUNTRY_ROWS = [
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ',
  'BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ',
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ',
  'DE DJ DK DM DO DZ',
  'EC EE EG EH ER ES ET',
  'FI FJ FK FM FO FR',
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY',
  'HK HM HN HR HT HU',
  'ID IE IL IM IN IO IQ IR IS IT',
  'JE JM JO JP',
  'KE KG KH KI KM KN KP KR KW KY KZ',
  'LA LB LC LI LK LR LS LT LU LV LY',
  'MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ',
  'NA NC NE NF NG NI NL NO NP NR NU NZ',
  'OM',
  'PA PE PF PG PH PK PL PM PN PR PS PT PW PY',
  'QA',
  'RE RO RS RU RW',
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ',
  'TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ',
  'UA UG UM US UY UZ',
  'VA VC VE VG VI VN VU',
  'WF WS',
  'YE YT',
  'ZA ZM ZW',
];
export const ISO_COUNTRY_CODES = ISO_COUNTRY_ROWS.join(' ').split(' ');
