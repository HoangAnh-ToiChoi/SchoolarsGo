import { DEGREE_LABELS } from '~/utils/scholarship';

// Chỉ cho bản demo (không có backend): tính "Bạn có đủ điều kiện?" từ dữ liệu minh họa để khối không lệch phần còn lại
// của trang. Cùng luật và cùng chữ need / have với ScholarGo-api/src/services/eligibility/eligibility.service.js: NULL = "Chưa rõ".
// Hồ sơ demo chỉ ghi điểm ở english_level "IELTS x" nên không quy đổi chứng chỉ khác.
const LABELS = { ...DEGREE_LABELS, Any: 'Mọi bậc học' };
const TRUSTED_DEGREE_SOURCES = ['category', 'title', 'admin'];

const check = (criterion, status, need, have) => ({ criterion, status, need, have });
const positiveOrNull = (value) => (Number(value) > 0 ? Number(value) : null);
const formatScore = (value) => value.toFixed(Math.round(value * 100) % 10 === 0 ? 1 : 2);
const textOrNull = (value, format) => (value === null ? null : format(value));

// Thiếu một trong hai phía thì chưa kết luận được
function judge(need, have, isMet) {
  if (need === null || have === null) return 'unknown';
  return isMet(have, need) ? 'pass' : 'fail';
}

function checkDegree({ target_degree: target = null }, { degree = null, degree_source: source }) {
  const trusted = TRUSTED_DEGREE_SOURCES.includes(source);
  const label = textOrNull(degree, (value) => LABELS[value] ?? value);
  const unsure = degree !== null && !trusted;
  const need = unsure ? `${label} (chưa chắc, xem bài gốc)` : label;

  // "Mọi bậc học" chỉ Đạt khi nguồn tin cậy; nguồn chưa tin thì Đạt / Thiếu đều chỉ là "Chưa rõ"
  let status = judge(degree, target, (have, wanted) => have === wanted || have === 'Any');
  if (degree === 'Any') status = 'pass';
  if (!trusted && status !== 'unknown') status = 'unknown';

  return check('degree', status, need, textOrNull(target, (value) => LABELS[value] ?? value));
}

function checkScore(criterion, required, value, format) {
  const need = positiveOrNull(required);
  const status = judge(need, value, (have, min) => have >= min);

  return check(criterion, status, textOrNull(need, format), textOrNull(value, format));
}

function checkNationality({ nationality = null }, { eligible_nationalities: codes = [] }) {
  const allowed = codes?.length ? codes : null;
  const status = judge(allowed, nationality, (have, list) => list.includes(have));

  return check('nationality', status, allowed?.join(', ') ?? null, nationality);
}

// Chỉ có năm sinh: tuổi thật là (năm nay - năm sinh) hoặc kém 1, sát ngưỡng thì "Chưa rõ"
function checkMaxAge(profile, scholarship, year) {
  const maxAge = positiveOrNull(scholarship.max_age);
  const birthYear = positiveOrNull(profile.birth_year);
  let status = judge(maxAge, birthYear, (born, limit) => year - born <= limit);
  if (status === 'fail' && year - birthYear - 1 <= maxAge) status = 'unknown';

  const need = textOrNull(maxAge, (value) => `tối đa ${value} tuổi`);
  return check('maxAge', status, need, textOrNull(birthYear, (value) => `sinh năm ${value}`));
}

function toOverall(checks) {
  if (checks.some((c) => c.status === 'fail')) return 'ineligible';
  return checks.some((c) => c.status === 'unknown') ? 'unknown' : 'eligible';
}

export function evaluateDemoEligibility(profile, scholarship, year = new Date().getFullYear()) {
  const gpa = profile.gpa ?? null;
  const ielts = profile.english_level?.match(/IELTS\s*(\d+\.?\d*)/i)?.[1];
  const checks = [
    checkDegree(profile, scholarship),
    checkScore('gpa', scholarship.min_gpa, gpa, (value) => `${formatScore(value)}/4`),
    checkScore('ielts', scholarship.min_ielts, ielts ? Number(ielts) : null, formatScore),
    checkNationality(profile, scholarship),
    checkMaxAge(profile, scholarship, year),
  ];

  return { overall: toOverall(checks), checks };
}
