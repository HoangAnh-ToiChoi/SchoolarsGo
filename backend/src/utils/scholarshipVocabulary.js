import {
  ANY_DEGREE,
  COUNTRY_ALIASES,
  COUNTRY_EXACT_ALIASES,
  COVERAGE_ALIASES,
} from '~/constants/scholarshipVocabulary.js';

/*
 * Nơi duy nhất quy mọi cách viết về giá trị chuẩn của scholarships: nước ("UK", "Anh", "Vương quốc Anh" → "United Kingdom"),
 * mức tài trợ ("Tuition Only" → "Tuition") và luật "bậc học này có hợp mong muốn kia không".
 * Ghi (ingestion, admin) và đọc (lọc, gợi ý, chat) cùng gọi ở đây để hai bên luôn nói cùng một chữ.
 */

/** "Vương Quốc  Anh" → "vuong quoc anh", "U.K." → "u k": bỏ dấu, chữ thường, dấu câu thành khoảng trắng. */
function normalizeSpelling(value) {
  const unaccented = String(value).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const lowered = unaccented.replace(/đ/gi, 'd').toLowerCase();
  return lowered.replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Bảng tra cách viết đã chuẩn hóa → giá trị chuẩn (tên chuẩn cũng là một cách viết). */
function buildLookup(...groups) {
  const lookup = new Map();
  for (const group of groups) {
    for (const [canonical, aliases] of Object.entries(group)) {
      const spellings = [canonical, ...aliases];
      spellings.forEach(spelling => lookup.set(normalizeSpelling(spelling), canonical));
    }
  }
  return lookup;
}

const COUNTRY_LOOKUP = buildLookup(COUNTRY_ALIASES, COUNTRY_EXACT_ALIASES);
const COVERAGE_LOOKUP = buildLookup(COVERAGE_ALIASES);

function lookupSpelling(lookup, value) {
  if (value === null || value === undefined) return null;
  const key = normalizeSpelling(value);
  return lookup.get(key) ?? null;
}

/** Tên nước chuẩn của một cách viết bất kỳ, không nhận ra → null. */
function canonicalCountry(value) {
  return lookupSpelling(COUNTRY_LOOKUP, value);
}

/** Giá trị ghi vào cột country: tên chuẩn nếu nhận ra, không thì giữ chữ đã gõ (bỏ khoảng trắng thừa). */
function toCountryValue(value) {
  if (value === null || value === undefined) return value;
  return canonicalCountry(value) ?? String(value).trim();
}

/** Mức tài trợ chuẩn (Full, Partial, Tuition, Stipend, Accommodation), không nhận ra → null. */
function canonicalCoverage(value) {
  return lookupSpelling(COVERAGE_LOOKUP, value);
}

/** Giá trị ghi vào cột coverage: giá trị chuẩn nếu nhận ra, không thì giữ chữ đã gõ. */
function toCoverageValue(value) {
  if (value === null || value === undefined) return value;
  return canonicalCoverage(value) ?? String(value).trim();
}

/** Hai cách viết có cùng một nước không. Nước ngoài danh sách thì so chữ đã chuẩn hóa: tên học bổng chứa tên mong muốn. */
function isSameCountry(scholarshipCountry, wantedCountry) {
  const scholarship = canonicalCountry(scholarshipCountry);
  const wanted = canonicalCountry(wantedCountry);
  if (scholarship && wanted) return scholarship === wanted;

  const scholarshipText = normalizeSpelling(scholarshipCountry);
  return scholarshipText.includes(normalizeSpelling(wantedCountry));
}

/** Mong muốn không giới hạn bậc: chưa chọn hoặc chọn 'Any'. */
function isAnyDegreeWish(wantedDegree) {
  return !wantedDegree || wantedDegree === ANY_DEGREE;
}

/** Bậc của học bổng có hợp mong muốn không: học bổng 'Any' hợp mọi bậc, mong muốn 'Any' nhận mọi học bổng. */
function degreeSatisfies(scholarshipDegree, wantedDegree) {
  if (isAnyDegreeWish(wantedDegree)) return true;
  return scholarshipDegree === ANY_DEGREE || scholarshipDegree === wantedDegree;
}

export {
  normalizeSpelling,
  canonicalCountry,
  toCountryValue,
  canonicalCoverage,
  toCoverageValue,
  isSameCountry,
  isAnyDegreeWish,
  degreeSatisfies,
};
