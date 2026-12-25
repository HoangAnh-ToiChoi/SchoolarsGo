// Giới hạn của server (admin.validation)
export const MAX_LONG_TEXT = 5000;

// Yêu cầu xét điều kiện (admin.validation): tuổi tối đa 10–100; quốc tịch là mã ISO 2 chữ cách nhau dấu phẩy
export const MAX_AGE_RANGE = { min: 10, max: 100 };
export const NATIONALITY_INPUT_PATTERN = '\\s*[A-Za-z]{2}(\\s*,\\s*[A-Za-z]{2})*\\s*';

export const DEGREE_OPTIONS = ['Bachelor', 'Master', 'PhD', 'Any'];

export const COVERAGE_OPTIONS = [
  { value: 'Full', label: 'Toàn phần' },
  { value: 'Partial', label: 'Bán phần' },
];
