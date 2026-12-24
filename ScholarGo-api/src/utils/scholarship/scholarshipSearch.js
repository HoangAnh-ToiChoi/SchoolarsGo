import {
  COUNTRY_ALIASES, COUNTRY_EXACT_ALIASES, COVERAGE_ALIASES,
  DEGREE_ALIASES, DEGREE_WEAK_ALIASES, SEARCH_STOPWORDS,
} from '~/constants/scholarshipVocabulary.js';
import { normalizeSpelling } from '~/utils/scholarship/scholarshipVocabulary.js';

/*
 * Ô tìm kiếm: tên học bổng lưu bằng tiếng Anh nên gõ "Nhật", "thạc sĩ", "toàn phần" so tên không bao giờ ra.
 * Tra từ khóa qua cùng bảng từ vựng với bộ lọc để lọc theo cột country / degree / coverage; chữ còn lại vẫn so tên.
 * So sau khi bỏ dấu nên gõ không dấu ("nhat", "thac si") cũng nhận.
 */

const MAX_TERM_WORDS = 4; // cách viết dài nhất: "united states of america"

const isSingleWord = alias => !normalizeSpelling(alias).includes(' ');

/** Thêm một nhóm cách viết vào bảng tra; cách viết đã có (nhóm mạnh thêm trước) thì giữ nguyên. */
function addTerms(lookup, kind, groups, { weak = () => false, withCanonical = true } = {}) {
  for (const [value, aliases] of Object.entries(groups)) {
    const spellings = withCanonical ? [value, ...aliases] : aliases;
    for (const spelling of spellings) {
      const key = normalizeSpelling(spelling);
      if (!lookup.has(key)) lookup.set(key, { kind, value, weak: weak(spelling) });
    }
  }
}

function buildSearchLookup() {
  const lookup = new Map();
  SEARCH_STOPWORDS.forEach(word => lookup.set(normalizeSpelling(word), { kind: 'stop', weak: false }));
  addTerms(lookup, 'country', COUNTRY_ALIASES);
  addTerms(lookup, 'degree', DEGREE_ALIASES);
  addTerms(lookup, 'coverage', COVERAGE_ALIASES);
  // Một âm tiết tiếng Việt dễ là từ khác ("cập nhật", "y khoa", "anh" đại từ): chỉ tính khi cả ô toàn là từ vựng
  addTerms(lookup, 'country', COUNTRY_EXACT_ALIASES, { weak: isSingleWord, withCanonical: false });
  addTerms(lookup, 'degree', DEGREE_WEAK_ALIASES, { weak: () => true, withCanonical: false });
  return lookup;
}

const SEARCH_LOOKUP = buildSearchLookup();

/** Cách viết dài nhất bắt đầu ở từ thứ `start` ("nhật bản" thắng "nhật"), không có → null. */
function longestTerm(keys, start) {
  const maxLength = Math.min(MAX_TERM_WORDS, keys.length - start);
  for (let length = maxLength; length > 0; length -= 1) {
    const phrase = keys.slice(start, start + length).join(' ');
    const key = phrase.replace(/\s+/g, ' ').trim();
    const term = key && SEARCH_LOOKUP.get(key);
    if (term) return { term, start, length };
  }
  return null;
}

const indexesOf = hit => Array.from({ length: hit.length }, (_, offset) => hit.start + offset);

function uniqueValues(terms, kind) {
  const values = terms.filter(t => t.kind === kind).map(t => t.value);
  return [...new Set(values)];
}

/**
 * "học bổng Nhật thạc sĩ" → { countries: ['Japan'], degrees: ['Master'], coverages: [], text: '' }.
 * `text` = các từ không nhận ra (giữ nguyên chữ đã gõ) để so tên / đơn vị cấp; từ đệm ("học bổng", "du học") bị bỏ.
 */
function parseSearch(search) {
  const trimmed = String(search ?? '').trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const keys = words.map(normalizeSpelling);
  const strong = [];
  const weak = [];
  const unknown = [];

  let index = 0;
  while (index < words.length) {
    const hit = longestTerm(keys, index);
    if (!hit) {
      unknown.push(index);
      index += 1;
      continue;
    }
    (hit.term.weak ? weak : strong).push(hit);
    index += hit.length;
  }

  const weakAccepted = unknown.length === 0;
  const terms = [...strong, ...(weakAccepted ? weak : [])].map(hit => hit.term);
  const rejectedWeak = weakAccepted ? [] : weak.flatMap(indexesOf);
  const textIndexes = [...unknown, ...rejectedWeak].sort((a, b) => a - b);

  return {
    countries: uniqueValues(terms, 'country'),
    degrees: uniqueValues(terms, 'degree'),
    coverages: uniqueValues(terms, 'coverage'),
    text: textIndexes.map(i => words[i]).join(' '),
  };
}

export { parseSearch };
