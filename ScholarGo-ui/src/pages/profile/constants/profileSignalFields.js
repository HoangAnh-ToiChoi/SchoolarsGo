import { DEGREES } from '~/utils/constants';

import { ELIGIBILITY_FIELDS } from './eligibilityFields';
import { GOAL_COUNTRY_OPTIONS, GOAL_MAJOR_OPTIONS } from './goalOptions';

// Nhóm "Thông tin cá nhân": thứ người dùng đang có. CV chỉ ghi gpa và birth_year trong nhóm này
export const PERSONAL_FIELDS = [
  { key: 'gpa', label: 'GPA (thang 4.0)', type: 'number', placeholder: '3.5', step: '0.01', min: '0', max: '4', colSpan: 1 },
  { key: 'english_level', label: 'Trình độ tiếng Anh', type: 'text', placeholder: 'IELTS 7.0', colSpan: 1 },
  ...ELIGIBILITY_FIELDS,
  { key: 'bio', label: 'Giới thiệu bản thân', type: 'textarea', placeholder: 'Viết vài dòng về bản thân, mục tiêu du học, thế mạnh học tập...', rows: 4, colSpan: 2 },
];

// Nhóm "Mong muốn du học": người dùng tự điền, CV không ghi cột target_* nào.
// Nước, ngành, bậc chọn từ danh sách để luôn khớp được với học bổng; kỳ nhập học gõ tay
export const STUDY_GOAL_FIELDS = [
  { key: 'target_country', label: 'Quốc gia muốn đến', type: 'chips', options: GOAL_COUNTRY_OPTIONS, searchLabel: 'Tìm nước khác' },
  { key: 'target_major', label: 'Ngành học mong muốn', type: 'chips', options: GOAL_MAJOR_OPTIONS, searchLabel: 'Tìm ngành khác' },
  { key: 'target_degree', label: 'Bậc học mong muốn', type: 'chips', options: DEGREES },
  { key: 'target_intake', label: 'Kỳ nhập học dự kiến', type: 'text', placeholder: 'Fall 2027', hint: 'Ghi mùa và năm, ví dụ Fall 2027 hoặc Spring 2028.', colSpan: 1 },
];
