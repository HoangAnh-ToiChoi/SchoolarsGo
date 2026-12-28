import { RECOMMEND_SEMANTIC_TERMS } from '~/constants/recommend.js';

const SHORT_TERM_LENGTH = 3;

function normalizeText(value) {
  const unaccented = String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const lettersOnly = unaccented.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  return lettersOnly.replace(/\s+/g, ' ').trim();
}

// Bỏ đại từ tiếng Anh "it" / "It" trong câu để không nhầm với ngành IT; ô chỉ ghi mỗi "it" thì vẫn là ngành
function dropPronoun(value) {
  const text = String(value || '').trim();
  return text.toLowerCase() === 'it' ? text : text.replace(/\b[Ii]t\b/g, ' ');
}

// Từ ngắn (it, ai, mba, law) phải trùng nguyên từ: "mitigation" không phải IT. Từ dài so từ đầu chữ: "environmental" vẫn là environment
function hasTerm(normalized, term) {
  const wanted = normalizeText(term);
  const isShort = wanted.length <= SHORT_TERM_LENGTH;
  return ` ${normalized} `.includes(isShort ? ` ${wanted} ` : ` ${wanted}`);
}

function tokenize(value) {
  const normalized = normalizeText(dropPronoun(value));
  const expanded = new Set(normalized.split(' ').filter(token => token.length > 2));

  for (const group of RECOMMEND_SEMANTIC_TERMS) {
    if (!group.some(term => hasTerm(normalized, term))) continue;
    const words = group.flatMap(term => normalizeText(term).split(' '));
    words.filter(word => word.length > 2).forEach(word => expanded.add(word));
  }

  return expanded;
}

/** Độ giống nhau (0–1) giữa hai đoạn chữ, từ cùng nhóm nghĩa coi như một. */
function similarity(left, right) {
  const leftTokens = tokenize(left);
  const rightTokens = tokenize(right);
  if (!leftTokens.size || !rightTokens.size) return 0;

  const overlap = [...leftTokens].filter(token => rightTokens.has(token)).length;
  return Math.min(1, overlap / Math.max(3, Math.min(leftTokens.size, rightTokens.size)));
}

export { similarity, normalizeText, dropPronoun };
