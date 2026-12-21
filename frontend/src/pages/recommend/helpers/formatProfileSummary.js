import { COUNTRY_LABELS, DEGREE_LABELS, labelOf } from '~/utils/scholarship';

// Dựng dòng tóm tắt hồ sơ thật trên trang Gợi ý (Nguyên tắc 7: chỉ hiện trường có giá trị).
export function formatProfileSummary(profile) {
  if (!profile || typeof profile !== 'object') return '';

  const parts = [];
  if (profile.major) parts.push(profile.major);
  if (profile.gpa !== null && profile.gpa !== undefined && profile.gpa !== '') {
    parts.push(`GPA ${profile.gpa}`);
  }
  if (profile.english_level) parts.push(profile.english_level);

  const countries = Array.isArray(profile.target_countries)
    ? profile.target_countries.filter(Boolean).map((c) => labelOf(COUNTRY_LABELS, c))
    : [];
  if (countries.length > 0) parts.push(`muốn đi ${countries.slice(0, 3).join(', ')}`);

  if (profile.degree_level) parts.push(labelOf(DEGREE_LABELS, profile.degree_level));

  return parts.length > 0 ? `Dựa trên hồ sơ: ${parts.join(' · ')}` : '';
}
