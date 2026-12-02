import { COUNTRY_ALIASES } from '~/constants/scholarshipVocabulary.js';

/**
 * Dò tên nước trong bài kéo về. Tên chuẩn và cách viết tiếng Anh dùng chung với cả backend (constants/scholarshipVocabulary.js);
 * cách viết tiếng Việt / viết tắt ngắn ("Anh", "us") không dò ở đây vì giữa câu thường là từ khác.
 */

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Tạo sẵn regex cho từng nước; xếp alias dài trước để "south korea" thắng "korea"
const MATCHERS = Object.entries(COUNTRY_ALIASES).map(([name, aliases]) => ({
  name,
  regex: new RegExp(
    `(?<![\\w])(?:${[...aliases].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')})(?![\\w])`,
    'i'
  ),
}));

/** Tìm nước đầu tiên xuất hiện trong chuỗi, hoặc null. */
function findCountry(text = '') {
  let best = null;
  for (const { name, regex } of MATCHERS) {
    const m = regex.exec(text);
    if (m && (best === null || m.index < best.index)) best = { name, index: m.index };
  }
  return best ? best.name : null;
}

/** "south-korea" hoặc "uk" (slug chuyên mục) → tên nước chuẩn, hoặc null nếu slug không phải tên nước. */
function countryFromSlug(slug = '') {
  const phrase = slug.replace(/-/g, ' ');
  for (const { name, regex } of MATCHERS) {
    const m = regex.exec(phrase);
    if (m && m[0].length === phrase.length) return name;
  }
  return null;
}

export { findCountry, countryFromSlug };