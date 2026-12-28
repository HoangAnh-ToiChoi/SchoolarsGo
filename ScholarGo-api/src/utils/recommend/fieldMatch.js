import { FIELD_AREAS, FIELD_MATCH_SCORES, FIELDS } from '~/constants/fieldTaxonomy.js';
import { dropPronoun, normalizeText, similarity } from '~/utils/recommend/textSimilarity.js';

const NODES = { ...FIELD_AREAS, ...FIELDS };
const SEPARATORS = /[,;:/|()&\n]+/;
// Từ đệm: "ngành Kỹ thuật" vẫn là cả khối kỹ thuật, còn "Petroleum Engineering" là một ngành cụ thể chưa có trong bảng
const FILLER_WORDS = new Set(['and', 'or', 'of', 'in', 'the', 'for', 'va', 'nganh', 'studies', 'related', 'fields', 'degree', 'program', 'programs', 'programmes']);

const nameToNode = new Map(Object.entries(NODES).flatMap(([node, { names }]) => names.map(name => [name, node])));
// Cụm dài đứng trước: "software engineering" được nhận trọn, không rơi chữ "engineering" sang khối kỹ thuật
const longestFirst = [...nameToNode.keys()].sort((a, b) => b.length - a.length);
const NAME_PATTERN = new RegExp(`\\b(?:${longestFirst.join('|')})\\b`, 'g');

// Khối của khối cũng tính: Mechanical → engineering → stem
function areasOf(node) {
  const direct = NODES[node].areas ?? [];
  return [...direct, ...direct.flatMap(areasOf)];
}

function isNear(left, right) {
  return Boolean(NODES[left].near?.includes(right) || NODES[right].near?.includes(left));
}

function toAscii(value) {
  // normalize('NFD') không tách được "đ"
  return normalizeText(dropPronoun(value).replace(/đ/gi, 'd'));
}

function parse(value) {
  const segments = String(value || '').split(SEPARATORS).map(toAscii);
  const nodes = new Set();
  const rest = segments.map(segment => segment.replace(NAME_PATTERN, (name) => {
    nodes.add(nameToNode.get(name));
    return ' ';
  }));
  const extraWords = rest.join(' ').split(' ').filter(word => word && !FILLER_WORDS.has(word));

  return { nodes: [...nodes], hasExtraWords: extraWords.length > 0 };
}

function nodeScore(wanted, offered) {
  if (wanted === offered) return FIELD_MATCH_SCORES.exact;
  // Muốn học cả khối kỹ thuật mà học bổng cho riêng cơ khí thì coi như ngành gần
  if (isNear(wanted, offered) || areasOf(offered).includes(wanted)) return FIELD_MATCH_SCORES.near;
  return areasOf(wanted).includes(offered) ? FIELD_MATCH_SCORES.broad : 0;
}

// Ngành chưa có trong bảng: ghi đúng tên thì trọn điểm, còn lại chỉ là chung từ nên không vượt mức khối rộng
function textMatch(wantedField, scholarshipField) {
  const wanted = toAscii(wantedField);
  if (wanted && ` ${toAscii(scholarshipField)} `.includes(` ${wanted} `)) return FIELD_MATCH_SCORES.exact;
  return Math.min(similarity(wantedField, scholarshipField), FIELD_MATCH_SCORES.broad);
}

/**
 * Độ khớp giữa ngành của người dùng và ngành ghi trong học bổng: đúng ngành 1, ngành gần 0,7, khối rộng 0,5, còn lại 0.
 * Ngành chưa có trong bảng (constants/fieldTaxonomy.js) thì so theo chữ (textMatch).
 */
function fieldMatch(wantedField, scholarshipField) {
  const wanted = parse(wantedField);
  const offered = parse(scholarshipField);
  if (!wanted.nodes.length || !offered.nodes.length) return textMatch(wantedField, scholarshipField);

  const scores = wanted.nodes.flatMap(left => offered.nodes.map(right => nodeScore(left, right)));
  const best = Math.max(...scores);
  // Chỉ nhận ra khối ("Petroleum Engineering" → kỹ thuật): không đủ căn cứ để nói đúng ngành hay ngành gần
  const isUnknownField = wanted.hasExtraWords && wanted.nodes.every(node => node in FIELD_AREAS);
  return isUnknownField ? Math.min(best, FIELD_MATCH_SCORES.broad) : best;
}

export { fieldMatch };
