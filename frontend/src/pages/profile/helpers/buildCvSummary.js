import { CV_DEGREE_LABELS, CV_FIELDS_META } from '~/pages/profile/constants';

function formatCertificate({ type, score, level }) {
  return score !== undefined ? `${type} ${score}` : `${type} ${level}`;
}

function formatValue(key, value) {
  if (key === 'certificates') return value.map(formatCertificate).join(', ');
  if (key === 'current_degree') return CV_DEGREE_LABELS[value] ?? value;
  return String(value);
}

/** Những gì AI đã đọc từ CV và ghi vào hồ sơ: dòng nhãn + giá trị, cùng lĩnh vực và kỹ năng để hiện dạng chip. */
export function buildCvSummary(extracted = {}) {
  const present = CV_FIELDS_META.filter(({ key }) => extracted[key] !== undefined && extracted[key] !== null);
  const rows = present.map(({ key, label }) => ({ key, label, value: formatValue(key, extracted[key]) }));

  return { rows, fields: extracted.fields ?? [], skills: extracted.skills ?? [] };
}
