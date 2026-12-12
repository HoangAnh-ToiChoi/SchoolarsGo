// Tối đa số học bổng tương tự trả về, giống SIMILAR_LIMIT của backend (constants/rank.js)
const DEMO_SIMILAR_LIMIT = 6;

const sharesValue = (source, candidate, key) => Boolean(source[key]) && candidate[key] === source[key];

// Mỗi điểm chung (nước, bậc học, ngành) cộng 1: cùng luật dự phòng của similar.service ở backend
const sharedPoints = (source, candidate) =>
  ['country', 'degree', 'field_of_study'].filter((key) => sharesValue(source, candidate, key)).length;

/** Học bổng tương tự cho bản demo: bỏ chính nó, bỏ dòng không chung điểm nào, nhiều điểm chung xếp trước. */
export function buildDemoSimilarScholarships(source, scholarships, limit = DEMO_SIMILAR_LIMIT) {
  return scholarships
    .filter((candidate) => candidate.id !== source.id)
    .map((candidate) => ({ candidate, points: sharedPoints(source, candidate) }))
    .filter((entry) => entry.points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, limit)
    .map((entry) => entry.candidate);
}
