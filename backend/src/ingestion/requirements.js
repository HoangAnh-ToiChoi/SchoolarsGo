import { ISO_COUNTRY_CODES } from '~/constants/country.js';

/**
 * BƯỚC 3 (tiếp) — Yêu cầu xét điều kiện bằng luật chữ: ngành, quốc tịch được nhận, tuổi tối đa (B15).
 * Chỉ đọc khi bài ghi rõ bằng nhãn; không chắc thì trả null. null nghĩa là "Chưa rõ", không loại học bổng.
 */

/* ───────────── Ngành ───────────── */

// Chỉ [ \t] quanh dấu hai chấm, không xếp nhiều \s* liền nhau: \s* chồng nhau làm regex chạy mãi (ReDoS) với bài nhiều dòng trống
const FIELD_LABEL = /(?:fields?|areas?|subjects?)[ \t]+of[ \t]+study[ \t]*:?[ \t]*\r?\n?[ \t]*([^\r\n]{3,255})|(?:eligible|available)[ \t]+(?:fields|subjects|programmes|programs|courses)[ \t]*:?[ \t]*\r?\n?[ \t]*([^\r\n]{3,255})/i;
const FIELD_MAX = 255;

function findFieldOfStudy(text) {
  const match = text.match(FIELD_LABEL);
  if (!match) return null;

  const value = (match[1] ?? match[2]).trim();
  const cleaned = value.replace(/[.;:,]+$/, '').trim();
  return cleaned.length >= 3 ? cleaned.slice(0, FIELD_MAX) : null;
}

/* ───────────── Quốc tịch được nhận ───────────── */

// Nhãn nêu danh sách nước được nhận; bắt cả dòng ngay sau nhãn
const NATIONALITY_LABELS = [
  /(?:eligible|participating)[ \t]+(?:countries|nationalities|nationals)(?:[ \t]+(?:are|include))?[ \t]*:?[ \t]*\r?\n?[ \t]*([^\r\n]{2,600})/i,
  /open[ \t]+to[ \t]+(?:citizens|nationals|students|applicants)[ \t]+(?:of|from)[ \t]+([^\r\n]{2,600})/i,
  /(?:citizens|nationals)[ \t]+of[ \t]+(?:the[ \t]+following[ \t]+countries|these[ \t]+countries)[ \t]*:?[ \t]*\r?\n?[ \t]*([^\r\n]{2,600})/i,
];
// Mở cho mọi nước: không phải danh sách giới hạn nên để null
const ANY_NATIONALITY = /all\s+(?:nationalities|countries)|any\s+(?:nationality|country)|worldwide|international\s+students/i;
// Khớp giới hạn của admin (ADMIN_MAX_NATIONALITIES)
const MAX_NATIONALITIES = 50;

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
  const match = NATIONALITY_LABELS.map((label) => text.match(label)).find(Boolean);
  if (!match || ANY_NATIONALITY.test(match[1])) return null;

  const codes = countryCodesIn(match[1]);
  if (codes.length === 0 || codes.length > MAX_NATIONALITIES) return null;
  return codes;
}

/* ───────────── Tuổi tối đa ───────────── */

// [mẫu, số trừ đi]: "under the age of 35" là chưa tới 35 nên tối đa 34; "35 or younger" là tối đa 35
const AGE_PATTERNS = [
  [/\bunder\s+(?:the\s+)?age\s+of\s+(\d{2})\b/i, 1],
  [/\b(?:younger|less)\s+than\s+(\d{2})\s*(?:years|yrs)/i, 1],
  [/\bbelow\s+(?:the\s+age\s+of\s+)?(\d{2})\s*(?:years|yrs)/i, 1],
  [/\b(\d{2})\s*(?:years(?:\s+old)?|yrs)?\s+(?:of\s+age\s+)?or\s+(?:younger|under|below|less)\b/i, 0],
  [/\b(?:maximum|max\.?|upper)[ \t]+age(?:[ \t]+limit)?[ \t]*(?:is|of|:)?[ \t]*(\d{2})\b/i, 0],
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

export { extractRequirements };
