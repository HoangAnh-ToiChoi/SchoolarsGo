import { NATIONALITY_OPTIONS } from './nationalityOptions';

// Năm sinh nhỏ nhất server nhận (PROFILE_BIRTH_YEAR_MIN ở backend/src/constants/profile.js)
export const BIRTH_YEAR_MIN = 1940;

// Hai trường dùng để xét điều kiện học bổng (quốc tịch, tuổi tối đa). Không tính vào % hoàn thiện:
// getProfileCompletion (utils/profileCompletion.js) chỉ đếm danh sách riêng của nó, giữ đúng thang điểm hiện có
export const ELIGIBILITY_FIELDS = [
  { key: 'nationality', label: 'Quốc tịch', type: 'select', placeholder: 'Chọn quốc tịch', options: NATIONALITY_OPTIONS, colSpan: 1 },
  { key: 'birth_year', label: 'Năm sinh', type: 'number', placeholder: '2002', step: '1', min: String(BIRTH_YEAR_MIN), colSpan: 1 },
];

// Xóa ô thì gửi null (server ghi NULL = "Chưa rõ"); gửi chuỗi rỗng thì server trả 400
export const CLEARABLE_FIELDS = ['nationality', 'birth_year'];
