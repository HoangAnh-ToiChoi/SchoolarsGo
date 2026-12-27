import { COUNTRY_ALIASES, COUNTRY_EXACT_ALIASES } from '~/constants/scholarshipVocabulary.js';

/**
 * Dò tên nước trong bài kéo về. Tên chuẩn và cách viết tiếng Anh dùng chung với cả backend (constants/scholarshipVocabulary.js);
 * cách viết một từ ("Anh", "us", "Nga") không dò ở đây vì giữa câu thường là từ khác; cách viết nhiều từ ("Nhật Bản") thì dò được.
 */

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Tạo sẵn regex cho từng nước; xếp alias dài trước để "south korea" thắng "korea"
const MATCHERS = Object.entries(COUNTRY_ALIASES).map(([name, aliases]) => {
  const phrases = (COUNTRY_EXACT_ALIASES[name] ?? []).filter((alias) => alias.includes(' '));
  const longestFirst = [...aliases, ...phrases].sort((a, b) => b.length - a.length);
  const pattern = longestFirst.map(escapeRegExp).join('|');
  return { name, regex: new RegExp(`(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])`, 'iu') };
});

// Cụm chứa tên nước nhưng chỉ nơi khác: đổi về nước đúng, hoặc bỏ đi khi không phải nước trong danh sách
const MISLEADING_PHRASES = [
  [/\bhong kong,?\s+(?:sar,?\s+)?china\b/gi, 'Hong Kong'],
  [/\bnorthern ireland\b/gi, 'United Kingdom'],
  [/\bnew (?:england|mexico)\b/gi, 'United States'],
  [/\b(?:north korea|(?:latin|south|north|central|bank of) america)\b/gi, ' '],
];

function replaceMisleading(text) {
  return MISLEADING_PHRASES.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), text);
}

/** Mọi nước nhắc tới trong chuỗi, theo thứ tự xuất hiện: [{ name, index }]. */
function findCountries(text = '') {
  const cleaned = replaceMisleading(text);
  const matches = MATCHERS.map(({ name, regex }) => ({ name, index: cleaned.search(regex) }));
  return matches.filter(({ index }) => index !== -1).sort((a, b) => a.index - b.index);
}

/** Tên nước đầu tiên xuất hiện trong chuỗi, hoặc null. */
function findCountry(text) {
  return findCountries(text)[0]?.name ?? null;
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

export { findCountries, findCountry, countryFromSlug };