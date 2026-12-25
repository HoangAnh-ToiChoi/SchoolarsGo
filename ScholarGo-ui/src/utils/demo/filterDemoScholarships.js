import { getScope } from '~/utils/scholarship';

// Bậc học cụ thể thì học bổng "Any" (mọi bậc) cũng khớp, giống backend
const SPECIFIC_DEGREES = ['Bachelor', 'Master', 'PhD'];

const contains = (text, query) => String(text ?? '').toLowerCase().includes(String(query).toLowerCase());

// Học bổng không đặt yêu cầu (null) vẫn giữ: người dùng nào cũng đủ điều kiện
const meetsMinimum = (required, value) => required === null || required === undefined || required <= Number(value);

function matchesDegree(scholarship, degree) {
  if (scholarship.degree === degree) return true;
  return SPECIFIC_DEGREES.includes(degree) && scholarship.degree === 'Any';
}

// Một bộ lọc = một điều kiện, cùng luật với scholarship.model.js của backend
const MATCHERS = {
  search: (s, q) => contains(s.title, q) || contains(s.provider, q),
  country: (s, q) => contains(s.country, q),
  scope: (s, scope) => getScope(s) === scope,
  degree: matchesDegree,
  language: (s, language) => s.language === language,
  coverage: (s, coverage) => s.coverage === coverage,
  field: (s, q) => contains(s.field_of_study, q),
  min_gpa: (s, gpa) => meetsMinimum(s.min_gpa, gpa),
  min_ielts: (s, ielts) => meetsMinimum(s.min_ielts, ielts),
  amount_min: (s, amount) => s.amount !== null && s.amount !== undefined && s.amount >= Number(amount),
};

// page, limit... không phải bộ lọc; giá trị rỗng coi như chưa chọn
const isUsedFilter = ([key, value]) => key in MATCHERS && value !== '' && value != null;

/** Lọc học bổng demo theo tham số GET /scholarships: phải khớp mọi bộ lọc đang bật. */
export function filterDemoScholarships(scholarships, params = {}) {
  const active = Object.entries(params).filter(isUsedFilter);
  const matchesAll = (s) => active.every(([key, value]) => MATCHERS[key](s, value));
  return scholarships.filter(matchesAll);
}
