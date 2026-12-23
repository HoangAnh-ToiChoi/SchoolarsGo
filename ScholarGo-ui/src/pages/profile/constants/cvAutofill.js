export const CV_MAX_FILE_SIZE = 5 * 1024 * 1024;
export const CV_ALLOWED_EXTENSIONS = ['.pdf', '.docx'];

export const CV_DEGREE_LABELS = {
  Bachelor: 'Cử nhân (Bachelor)',
  Master: 'Thạc sĩ (Master)',
  PhD: 'Tiến sĩ (PhD)',
};

// Các trường POST /profile/cv đọc được và ghi thẳng vào hồ sơ, theo thứ tự hiện trong hộp thoại
export const CV_FIELDS_META = [
  { key: 'gpa', label: 'GPA (thang 4.0)' },
  { key: 'certificates', label: 'Chứng chỉ' },
  { key: 'birth_year', label: 'Năm sinh' },
  { key: 'current_degree', label: 'Bậc học hiện tại' },
  { key: 'major', label: 'Ngành học hiện tại' },
  { key: 'experience', label: 'Kinh nghiệm làm việc / nghiên cứu' },
];
