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

  if (profile.target_country) parts.push(`muốn đi ${labelOf(COUNTRY_LABELS, profile.target_country)}`);
  if (profile.target_degree) parts.push(labelOf(DEGREE_LABELS, profile.target_degree));

  return parts.length > 0 ? `Dựa trên hồ sơ: ${parts.join(' · ')}` : '';
}
