import { BIRTH_YEAR_MIN } from '~/pages/profile/constants/eligibilityFields';

export const CV_MAX_FILE_SIZE = 5 * 1024 * 1024;
export const CV_ALLOWED_EXTENSIONS = ['.pdf', '.docx'];
export const CV_CURRENT_DEGREES = ['Bachelor', 'Master', 'PhD'];

export const CV_DEGREE_LABELS = {
  Bachelor: 'Cử nhân (Bachelor)',
  Master: 'Thạc sĩ (Master)',
  PhD: 'Tiến sĩ (PhD)',
};

export const CV_MAX_CERTIFICATES = 10;
export const CV_CERTIFICATE_TYPE_MAX = 20;
export const CV_CERTIFICATE_LEVEL_MAX = 20;
export const CV_MAJOR_MAX = 100;
export const CV_EXPERIENCE_MAX = 2000;

// Các trường bản nháp từ POST /profile/cv khớp với PUT /profile
export const CV_FIELDS_META = [
  { key: 'gpa', label: 'GPA (thang 4.0)', type: 'number', step: '0.01', min: '0', max: '4', placeholder: 'VD: 3.5' },
  { key: 'certificates', label: 'Chứng chỉ', type: 'certificates' },
  { key: 'birth_year', label: 'Năm sinh', type: 'number', step: '1', min: String(BIRTH_YEAR_MIN), placeholder: 'VD: 2002' },
  { key: 'current_degree', label: 'Bậc học hiện tại', type: 'select', options: CV_CURRENT_DEGREES },
  { key: 'major', label: 'Ngành học hiện tại', type: 'text', maxLength: CV_MAJOR_MAX, placeholder: 'VD: Computer Science' },
  { key: 'experience', label: 'Kinh nghiệm làm việc / nghiên cứu', type: 'textarea', maxLength: CV_EXPERIENCE_MAX, placeholder: 'Tóm tắt kinh nghiệm...' },
];
