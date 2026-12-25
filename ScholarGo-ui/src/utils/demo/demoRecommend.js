import { COUNTRY_LABELS, labelOf } from '~/utils/scholarship';

function matchesCountry(scholarshipCountry, targetCountry) {
  if (!scholarshipCountry || !targetCountry) return false;
  const target = String(targetCountry).trim().toLowerCase();
  const raw = String(scholarshipCountry).trim().toLowerCase();
  const viLabel = labelOf(COUNTRY_LABELS, scholarshipCountry).toLowerCase();
  return raw === target || viLabel === target || target.includes(raw) || target.includes(viLabel);
}

function scoreScholarship(profile, scholarship) {
  const reasons = [];
  let score = 0.45;

  if (profile.gpa && (!scholarship.min_gpa || profile.gpa >= scholarship.min_gpa)) {
    score += 0.2;
    if (scholarship.min_gpa) reasons.push(`GPA ${profile.gpa} đạt yêu cầu tối thiểu ${scholarship.min_gpa}`);
  }
  if (profile.target_degree && (scholarship.degree === 'Any' || scholarship.degree === profile.target_degree)) {
    score += 0.15;
    reasons.push(scholarship.degree === 'Any' ? 'Bậc học linh hoạt với mục tiêu của bạn' : `Bậc học ${scholarship.degree} phù hợp`);
  }
  if (matchesCountry(scholarship.country, profile.target_country)) {
    score += 0.15;
    reasons.push(`Quốc gia ${scholarship.country} trùng với mục tiêu`);
  }
  if (reasons.length === 0) {
    reasons.push('Phù hợp tổng quan với hồ sơ học tập của bạn');
  }

  return { score: Math.min(0.98, Number(score.toFixed(2))), reasons };
}

/** Tạo danh sách gợi ý minh họa từ bộ học bổng demo theo đúng hợp đồng POST /api/recommend. */
export function buildDemoRecommendations(profile, scholarships, topN = 10) {
  if (!profile) return [];

  return scholarships
    .map((scholarship) => {
      const { score, reasons } = scoreScholarship(profile, scholarship);
      return {
        scholarship,
        match_score: score,
        confidence: 'medium',
        profile_gaps: profile.target_major ? [] : ['target_major'],
        profile_enrichment_gaps: ['bio'],
        profile_readiness: { overall: 0.72, core: 0.8, supporting: 0.5 },
        supporting_signals: { document_count: 2 },
        reasons,
        match_source: 'rules',
      };
    })
    .sort((a, b) => b.match_score - a.match_score)
    .slice(0, topN);
}
