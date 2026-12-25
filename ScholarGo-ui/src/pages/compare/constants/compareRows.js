import { formatCurrency, formatDate } from '~/utils/format';
import { COUNTRY_LABELS, COVERAGE_LABELS, DEGREE_LABELS, labelOf } from '~/utils/scholarship';

// Danh sách hàng tiêu chí trên bảng So sánh (UI 2.0).
export const COMPARE_ROWS = [
  {
    key: 'deadline',
    label: 'Hạn nộp',
    format: (v) => (v ? formatDate(v) : 'Chưa công bố'),
  },
  {
    key: 'amount',
    label: 'Giá trị',
    format: (v, s) => (v ? formatCurrency(v, s.currency) : null),
  },
  {
    key: 'coverage',
    label: 'Mức tài trợ',
    format: (v) => (v ? labelOf(COVERAGE_LABELS, v) : null),
  },
  {
    key: 'country',
    label: 'Quốc gia',
    format: (v) => (v ? labelOf(COUNTRY_LABELS, v) : null),
  },
  {
    key: 'degree',
    label: 'Bậc học',
    format: (v) => (v ? labelOf(DEGREE_LABELS, v) : null),
  },
  {
    key: 'min_gpa',
    label: 'GPA tối thiểu',
    format: (v) => (v !== null && v !== undefined && v !== '' ? `${v}/4.0` : null),
  },
  {
    key: 'min_ielts',
    label: 'Ngoại ngữ (IELTS)',
    format: (v) => (v !== null && v !== undefined && v !== '' ? `IELTS ${v}` : null),
  },
  {
    key: 'provider',
    label: 'Nhà tài trợ',
  },
  {
    key: 'field_of_study',
    label: 'Ngành học',
  },
  {
    key: 'language',
    label: 'Ngôn ngữ giảng dạy',
  },
];
