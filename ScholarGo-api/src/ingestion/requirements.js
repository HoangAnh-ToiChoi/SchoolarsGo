import { ISO_COUNTRY_CODES } from '~/constants/country.js';
import { RECOMMEND_SEMANTIC_TERMS } from '~/constants/recommend.js';

/**
 * BƯỚC 3 (tiếp) — Yêu cầu xét điều kiện bằng luật chữ: ngành, quốc tịch được nhận, tuổi tối đa (B15).
 * Chỉ đọc khi bài ghi rõ bằng nhãn; không chắc thì trả null. null nghĩa là "Chưa rõ", không loại học bổng.
 */

/* ───────────── Ngành ───────────── */

// Chỉ [ \t] quanh dấu hai chấm, không xếp nhiều \s* liền nhau: \s* chồng nhau làm regex chạy mãi (ReDoS) với bài nhiều dòng trống
// Sau nhãn phải có dấu hai chấm hoặc xuống dòng: "change your field of study during…" không phải nhãn
const FIELD_LABEL = /(?:(?:fields?|areas?|subjects?)[ \t]+of[ \t]+study|(?:eligible|available)[ \t]+(?:fields|subjects|programmes|programs|courses))[ \t]*(?::[ \t]*\r?\n?|\r?\n)[ \t]*([^\r\n]{3,255})((?:\r?\n[^\r\n]{0,255}){0,25})/gi;
const FIELD_MAX = 255;
// Câu mô tả chương trình, lời dẫn, hoặc "ngành nào cũng được": không phải tên ngành để so với hồ sơ và CV
const NOT_A_FIELD = /\b(?:any|all|undergraduate|postgraduate|programmes?|programs?|degrees?|courses?|ph\.?d|master'?s?|bachelor'?s?|universit(?:y|ies)|eligib\w*|scholarships?|fellowships?|current|relevant|available|depends?|vary|varies|will|can|must|should|see|click|supports?|is|are|wide range)\b/i;
// Danh sách mỗi ngành một dòng sau nhãn: gặp tiêu đề mục kế tiếp hoặc dòng dài thì hết danh sách
const NEXT_HEADING = /^(?:about|appl\w+|benefits?|coverage|deadlines?|documents?|duration|financial|funding|host|how|important|levels?|locations?|number|official|requirements?|required|selection|study|what|when|where|who|why)\b|[:.]$/i;
const LIST_ITEM_MAX = 60;
// Mô tả dài của bài cũ còn dùng được khi có nhắc tên ngành; nhận mọi ngành hoặc đang kể ngành bị loại thì không
const SUBJECT = new RegExp(`\\b(?:${RECOMMEND_SEMANTIC_TERMS.flat().filter((term) => term !== 'it').join('|')}|IT|scien(?:ce|ces|tific)|humanities|commerce|architecture|mathematics|physics|chemistry|biology)\\b`, 'i');
const FIRST_SENTENCE_END = /(?<=\p{L}{3}|\))\.\s/u; // câu sau thường là điều kiện, không phải ngành
const OPEN_OR_EXCLUDED = /\b(?:any|all|cannot|not|except|excluded)\b/i;

function findFieldOfStudy(text) {
  for (const [, first, rest] of text.matchAll(FIELD_LABEL)) {
    const field = cleanField(first.trim().replace(/[.;:,]+$/, ''));
    if (field) return field.length > LIST_ITEM_MAX ? field : joinList(field, rest);
  }
  return null;
}

/** "Economics" + các dòng ngành ngay dưới → "Economics, Business and Management, …", dừng trước khi dài quá cột. */
function joinList(first, rest) {
  let joined = first;
  for (const line of rest.split('\n').map((part) => part.trim()).filter(Boolean)) {
    if (line.length > LIST_ITEM_MAX || NEXT_HEADING.test(line) || !cleanField(line)) break;
    if (joined.length + line.length + 2 > FIELD_MAX) break;
    joined += `, ${line}`;
  }
  return joined;
}

/** Ngành của bài cũ khi lần này không đọc ra: giữ tên ngành, hoặc mô tả có nhắc ngành; câu cụt thì null. */
function keepOldField(value) {
  if (typeof value !== 'string') return null;
  const [text] = value.replace(/^[^\p{L}]+/u, '').split(FIRST_SENTENCE_END);
  if (cleanField(text)) return text;
  return /^\p{Lu}/u.test(text) && SUBJECT.test(text) && !OPEN_OR_EXCLUDED.test(text) ? text : null;
}

/** Tên ngành dùng được: bắt đầu bằng chữ hoa, không phải câu mô tả. Không thì null. */
function cleanField(value) {
  if (typeof value !== 'string') return null;
  const field = value.trim();
  if (field.length < 3 || field.length > FIELD_MAX) return null;
  return /^\p{Lu}/u.test(field) && !NOT_A_FIELD.test(field) ? field : null;
}

/* ───────────── Quốc tịch được nhận ───────────── */

// Nhãn nêu danh sách nước được nhận; bắt cả dòng ngay sau nhãn
// "Non-eligible countries" là danh sách bị loại, không lấy
const NATIONALITY_LABELS = [
  /(?<!\bnon-|\bnon |\bnot |\bin)(?:eligible|participating)[ \t]+(?:countries|nationalities|nationals)(?:[ \t]+(?:are|include))?[ \t]*:?[ \t]*\r?\n?[ \t]*([^\r\n]{2,600})/gi,
  /open[ \t]+to[ \t]+(?:citizens|nationals|students|applicants)[ \t]+(?:of|from)[ \t]+([^\r\n]{2,600})/gi,
  /(?:citizens|nationals)[ \t]+of[ \t]+(?:the[ \t]+following[ \t]+countries|these[ \t]+countries)[ \t]*:?[ \t]*\r?\n?[ \t]*([^\r\n]{2,600})/gi,
  /\bcitizens[ \t]+of[ \t]+([^\r\n]{2,600})/gi,
];
// Hết danh sách nước, phần sau là nơi học: "from ASEAN who wish to study in Japan"
const LIST_END = /\b(?:who|that|wishing|to[ \t]+study|studying)\b/i;
// Mở cho mọi nước: không phải danh sách giới hạn nên để null
const ANY_NATIONALITY = /all\s+(?:nationalities|countries)|any\s+(?:nationality|country)|worldwide|international\s+students/i;
// Khớp giới hạn của admin (ADMIN_MAX_NATIONALITIES)
const MAX_NATIONALITIES = 50;
const MAX_LISTS = 10;

// Cách viết thường gặp mà tên chuẩn tiếng Anh của Intl không có
const NAME_ALIASES = {
  'viet nam': 'VN', 'czech republic': 'CZ', 'ivory coast': 'CI', turkey: 'TR', 'republic of korea': 'KR',
  korea: 'KR', uk: 'GB', 'great britain': 'GB', usa: 'US', 'united states of america': 'US', 'the gambia': 'GM',
  palestine: 'PS', swaziland: 'SZ', 'cabo verde': 'CV', burma: 'MM', 'east timor': 'TL',
};

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Tên dài trước để "Papua New Guinea" thắng "Guinea", "Niger" không nuốt "Nigeria" (có ranh giới từ)
function buildNameMatchers() {
  const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
  // Tên Intl dùng dấu ’ ("Côte d’Ivoire"): đổi về ' cho khớp với chữ trong bài đã chuẩn hóa ở countryCodesIn
  const pairs = [...ISO_COUNTRY_CODES].map((code) => [regionNames.of(code).toLowerCase().replace(/’/g, '\''), code]);
  const all = [...pairs, ...Object.entries(NAME_ALIASES)];
  const sorted = all.sort((a, b) => b[0].length - a[0].length);

  return sorted.map(([name, code]) => ({ code, regex: new RegExp(`(?<![\\w])${escapeRegExp(name)}(?![\\w])`, 'gi') }));
}

const NAME_MATCHERS = buildNameMatchers();

// Mỗi tên tìm thấy được xóa khỏi chuỗi để tên ngắn hơn không khớp lại phần đã dùng
function countryCodesIn(list) {
  let rest = list.replace(/’/g, '\'');
  const codes = new Set();
  for (const { code, regex } of NAME_MATCHERS) {
    // search() không dùng lastIndex của regex có cờ g, nên gọi nhiều lần vẫn đúng
    if (rest.search(regex) === -1) continue;
    codes.add(code);
    rest = rest.replace(regex, ' ');
  }

  return [...codes];
}

function findNationalities(text) {
  for (const label of NATIONALITY_LABELS) {
    const lists = [...text.matchAll(label)].map((match) => match[1].split(LIST_END)[0]);
    if (lists.some((list) => ANY_NATIONALITY.test(list))) return null;

    // Một bài nhắc nhãn nhiều lần: danh sách đầy đủ nhất là danh sách thật
    const found = lists.slice(0, MAX_LISTS).map(countryCodesIn);
    const longest = found.sort((a, b) => b.length - a.length)[0] ?? [];
    if (longest.length > 0) return longest.length <= MAX_NATIONALITIES ? longest : null;
  }

  return null;
}

/* ───────────── Tuổi tối đa ───────────── */

// [mẫu, số trừ đi]: "under the age of 35" là chưa tới 35 nên tối đa 34; "35 or younger" là tối đa 35
const AGE_PATTERNS = [
  [/\bunder\s+(?:the\s+)?age\s+of\s+(\d{2})\b/i, 1],
  [/\bunder\s+(\d{2})\s*(?:years|yrs)\s*(?:old|of\s+age)/i, 1],
  [/\b(?:younger|less)\s+than\s+(\d{2})\s*(?:years|yrs)/i, 1],
  [/\bbelow\s+(?:the\s+age\s+of\s+)?(\d{2})\s*(?:years|yrs)/i, 1],
  [/\b(\d{2})\s*(?:years(?:\s+old)?|yrs)?\s+(?:of\s+age\s+)?or\s+(?:younger|under|below|less)\b/i, 0],
  [/\b(?:maximum|max\.?|upper)[ \t]+age(?:[ \t]+limit)?[ \t]*(?:is|of|:)?[ \t]*(\d{2})\b/i, 0],
  [/\bage[sd]?\s+(?:between\s+)?\d{2}\s*(?:-|and|to)\s*(\d{2})\b/i, 0],
  [/\bnot\s+(?:be\s+)?older\s+than\s+(\d{2})\b/i, 0],
  [/\bup\s+to\s+(?:the\s+age\s+of\s+)?(\d{2})\s*(?:years\s+old|years\s+of\s+age)/i, 0],
];
// Khớp CHECK scholarships_max_age_range của migration 008
const AGE_MIN = 10;
const AGE_MAX = 100;

function findMaxAge(text) {
  for (const [pattern, offset] of AGE_PATTERNS) {
    const match = text.match(pattern);
    if (!match) continue;

    const age = Number(match[1]) - offset;
    if (age >= AGE_MIN && age <= AGE_MAX) return age;
  }

  return null;
}

/** Ngành, quốc tịch (mã ISO), tuổi tối đa đọc được từ bài; thiếu thì null. */
// Chỉ đọc phần đầu bài: nhãn yêu cầu nằm gần đầu, và chặn trên thời gian chạy regex với bài rất dài
const SCAN_MAX_CHARS = 20000;

function extractRequirements(fullText) {
  const text = fullText.slice(0, SCAN_MAX_CHARS);
  return {
    fieldOfStudy: findFieldOfStudy(text),
    nationalities: findNationalities(text),
    maxAge: findMaxAge(text),
  };
}

export { extractRequirements, cleanField, keepOldField };
