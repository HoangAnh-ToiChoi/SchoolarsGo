import { NATIONALITY_OPTIONS, countryName } from '~/utils/nationality';

// Năm sinh nhỏ nhất server nhận (PROFILE_BIRTH_YEAR_MIN ở ScholarGo-api/src/constants/profile.js)
export const BIRTH_YEAR_MIN = 1940;

// Hai trường dùng để xét điều kiện học bổng (quốc tịch, tuổi tối đa); có tính vào % hoàn thiện (utils/profileCompletion.js)
export const ELIGIBILITY_FIELDS = [
  // toLabel: mã đã lưu nằm ngoài danh sách vẫn hiện tên nước (withCurrentOption)
  { key: 'nationality', label: 'Quốc tịch', type: 'select', placeholder: 'Chọn quốc tịch', options: NATIONALITY_OPTIONS, toLabel: countryName, colSpan: 1 },
  { key: 'birth_year', label: 'Năm sinh', type: 'number', placeholder: '2002', step: '1', min: String(BIRTH_YEAR_MIN), colSpan: 1 },
];

// Xóa ô (hoặc chọn lại dòng "Chọn …") thì gửi null (server ghi NULL = "Chưa rõ"); gửi chuỗi rỗng thì server
// trả 400 hoặc ghi GPA thành 0
export const CLEARABLE_FIELDS = ['gpa', 'target_degree', 'nationality', 'birth_year'];
