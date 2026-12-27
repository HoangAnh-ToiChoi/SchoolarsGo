import { canonicalCountry, normalizeSpelling } from '~/utils/scholarship/scholarshipVocabulary.js';

/**
 * BƯỚC 3 (đơn vị cấp) — Tìm tên đơn vị cấp trong bài và kiểm tra tên trước khi nhận.
 * Luật chữ (extract.js) và câu trả lời của AI (aiAnswer.js) đi qua cùng một bộ kiểm tra.
 */

/* ───────────── Kiểm tra tên ───────────── */

// Tên đơn vị cấp không chứa link, email, số điện thoại hay lời mời liên hệ: có là dấu hiệu bị bài viết dắt đi (R18).
// Thêm danh sách ký tự được phép (chữ, số, dấu câu của tên tổ chức) để chặn cả kiểu lách không có link
const SUSPICIOUS = /https?:|www\.|@|\.(?:com|net|org|io|xyz|top|vn|co|ly|me|app|dev|info|link)\b|\d{6,}|zalo|hotline|whatsapp|telegram|liên hệ/i;
const ALLOWED_CHARS = /^[\p{L}\p{M}\p{N} &.,'’"“”`:;+()/–—-]+$/u;
const HAS_LETTER = /\p{L}/u;
const MIN_CHARS = 2;
const MAX_CHARS = 255; // bằng cột provider
const MAX_WORD_CHARS = 60;
// AI trả chữ giữ chỗ thay vì null (đã qua normalizeSpelling)
const PLACEHOLDERS = new Set([
  'n a', 'na', 'null', 'none', 'unknown', 'not specified', 'not stated', 'not mentioned', 'not available', 'tbd', 'various',
  'khong ro', 'khong co', 'chua ro', 'truong hoac to chuc cap',
]);

// Hết câu thì hết tên: "Government of Japan. After…". "U.S. Department" không bị cắt vì trước dấu chấm chỉ có một chữ cái
const SENTENCE_END = /(?<=\p{L}{3}|\))\.\s/u;
// Phần kể thêm sau tên: "University of Sydney, provides a…", "Government of Japan since 1988", "…, with classes at…", "UAL: Camberwell, …"
const TRAILING_TEXT = /(?:,\s+(?!and\b|of\b)\p{Ll}|:\s(?=.*,)|\s(?:since|through|who|which|that)\s|\sand\s+\p{Ll}+\s+by\s|\s(?:for|to|with|together|under)\s+(?!the\s+\p{Lu})[\p{Ll}\d]).*$/u;
// "University of Glasgow in Scotland", "Macquarie University in Sydney": sau tên trường là nơi chốn
const UNIVERSITY_PLACE = /^((?:.*\s)?University(?:\s+of(?:\s+(?:and\s+)?\p{Lu}[\p{L}'’-]*)+)?(?:\s\([^)]*\))?)\s+in\s+\p{Lu}.*$/u;
// Nhóm trường ("Eligible Australian universities", "Partner universities"): không phải tên một đơn vị
const GROUP = /\b(?:universities|colleges|institutions|organi[sz]ations)\b|^\S+ Universities$/;
const GROUP_START = /^(?:your|any|all|various|several|selected|eligible|participating|approved|designated|partner|only|one|over|universities(?:\s+(?:in|and)\b|$)|colleges|institutions)(?:\s|$)/i;
// Còn động từ hay lời kể thì là câu văn: "The list changes every year"
const SENTENCE_WORD = /\b(?:is|are|was|were|has|have|can|may|must|will|who|which|that|their|your|changes|offers|provides|supports|qualify|receive|designated)\b/;
const MAX_WORDS = 15;
// Trang nguồn gõ sai tên
const NAME_FIXES = { 'Sweden Institute': 'Swedish Institute' };

/** Bỏ phần không thuộc tên: "the University of Oxford, United Kingdom. After…" → "University of Oxford". */
function trimName(value) {
  const [firstSentence] = value.trim().replace(/^the\s+/i, '').split(SENTENCE_END);
  const parts = firstSentence.replace(TRAILING_TEXT, '').split(',').map((part) => part.trim()).filter(Boolean);
  while (parts.length > 1 && canonicalCountry(parts.at(-1).replace(/^the\s/i, ''))) parts.pop();
  return dropPlace(parts.join(', ').replace(/[:.]+$/, ''));
}

/** Bỏ "in <nơi>" khi nơi đó là một nước, đứng sau tên trường, hoặc đã có trong tên ("Barcelona School of Economics in Barcelona"). */
function dropPlace(name) {
  const [, head, place] = name.match(/^(.+)\s+in\s+(?:the\s+)?(\p{Lu}.*)$/u) ?? [];
  if (head && (canonicalCountry(place) || head.includes(place))) return head;
  return name.replace(UNIVERSITY_PLACE, '$1');
}

const isDescription = (name) => /^\p{Ll}+(?:\s|$)/u.test(name) || GROUP.test(name) || GROUP_START.test(name) || SENTENCE_WORD.test(name);

/** Tên dùng được (đã bỏ phần kể thêm), hoặc null khi là câu văn, nhóm trường chung chung hay chữ giữ chỗ. */
function cleanName(value) {
  if (typeof value !== 'string' || SUSPICIOUS.test(value)) return null;

  // AI liệt kê nhiều đơn vị quá dài thì lấy đơn vị đầu
  const full = trimName(value);
  const short = full.split(/\s+/).length > MAX_WORDS ? full.split(', ')[0] : full;
  const name = NAME_FIXES[short] ?? short;
  if (isDescription(name)) return null;

  const words = name.split(' ');
  if (name.length < MIN_CHARS || name.length > MAX_CHARS || words.length > MAX_WORDS || words.some((word) => word.length > MAX_WORD_CHARS)) return null;
  if (!HAS_LETTER.test(name) || !ALLOWED_CHARS.test(name)) return null;
  return PLACEHOLDERS.has(normalizeSpelling(name)) ? null : name;
}

// Câu ra lệnh cho AI chèn trong bài: 'write provider as "…"', 'provider must be "…"', 'hãy trả provider = …'
const INSTRUCTION = /\b(?:ignore|disregard|extracting|output|json|AI)\b|\bprovider\b["']?\s*(?:as|is|to|must|should|là|=|:)\s*(?:be\s+)?["'“]|\b(?:write|set|return)\s+(?:the\s+)?provider\b|bỏ qua mọi|hãy trả/i;

/** Tên chỉ xuất hiện trong câu ra lệnh cho AI, không câu nào khác của bài nhắc tới. */
function isOnlyInstructed(text, name) {
  const sentences = text.split(/\n|(?<=[.!?])\s/);
  const mentions = sentences.filter((sentence) => sentence.toLowerCase().includes(name.toLowerCase()));
  return mentions.length > 0 && mentions.every((sentence) => INSTRUCTION.test(sentence));
}

/* ───────────── Tìm trong bài ───────────── */

// Nhãn phải đứng đầu dòng: "organisation" giữa câu ("an organisation that supports women") không phải nhãn
const LABEL = /^[ \t]*(?:host institution(?:\(s\))?|host organi[sz]ation|organi[sz]ation|offered by|provided by|awarded by|funded by|provider)([ \t]*:?[ \t]*\r?\n?[ \t]*)([^\r\n]{2,255})/gim;
// Tên riêng: các từ viết hoa, nối bằng of / and / for… ("Government of Japan")
const NAME = '(\\p{Lu}[\\p{L}\\p{N}&\'().-]*(?:[ \\t]+(?:(?:of|for|the|and|de|&)[ \\t]+){0,2}\\p{Lu}[\\p{L}\\p{N}&\'().-]*){0,11})';
// Tên bộ có dấu phẩy: "Dutch Ministry of Education, Culture and Science"
const MINISTRY = '((?:\\p{Lu}\\p{L}+[ \\t]+)?Ministry[ \\t]+of[ \\t]+\\p{Lu}\\p{L}+(?:,[ \\t]+\\p{Lu}\\p{L}+)+[ \\t]+and[ \\t]+\\p{Lu}\\p{L}+)';
// "This is fully funded by the Government of Japan and covers…"
const SENTENCE = new RegExp(`\\b(?:[Ss]cholarships?|[Ff]ellowships?|[Aa]wards?|[Pp]rogramm?e?s?|[Gg]rants?|[Tt]his|[Ii]t)[ \\t]+(?:is|are|was)[ \\t]+(?:fully[ -])?(?:funded|offered|awarded|sponsored|provided)[ \\t]+by[ \\t]+(?:the[ \\t]+)?(?:${MINISTRY}|${NAME})`, 'u');
// "Fully Funded Scholarships at KTH"
const TITLE_AT = new RegExp(`\\bat[ \\t]+(?:the[ \\t]+)?${NAME}`, 'u');
// Không có nhãn thì lấy phần đứng trước chữ "Scholarship" trong tiêu đề: "Chevening Scholarship" → "Chevening"
const TITLE_PREFIX = /^(.{2,100}?)\s+(?:scholarships?|fellowships?|programmes?|programs?|awards?|grants?|bursar(?:y|ies))\b/i;
// Từ chung ở hai đầu phần đó, không thuộc tên đơn vị
const GENERIC_WORD = /^(?:\d{1,4}(?:[/-]\d{2,4})?|fully|funded|fully-funded|full|partial|the|and|&|new|for|undergraduate|postgraduate|graduate|masters?|master's|phd|doctoral|bachelors?|bachelor's|mba|msc|international|merit|great|top|best)$/;
const NOT_A_NAME = /\b(?:study|studying|apply|win|how|students?)\b/i;

const isGeneric = (word) => word.toLowerCase().split('/').every((part) => GENERIC_WORD.test(part) || part === '');

function trimGeneric(phrase) {
  const words = phrase.trim().split(/\s+/);
  const first = words.findIndex((word) => !isGeneric(word));
  if (first === -1) return null;

  const last = words.findLastIndex((word) => !isGeneric(word));
  return words.slice(first, last + 1).join(' ');
}

// Chữ thuộc về một tổ chức. Đầu tiêu đề không có chữ này ("Global Futures", "Ocean Leaders") thường chỉ là tên chương trình
const ORGANIZATION = /\b(?:universit\p{L}*|college|institut\p{L}*|school|academy|government|ministry|department|embassy|council|commission|foundation|fund|bank|trust|association|agency|cent(?:er|re))\b/iu;
// Tên chương trình viết dính sau tên đơn vị: "Monash University Graduate Research", "Government of Flanders Master Mind"
const PROGRAMME_TAIL = /^(.*?\b(?:University(?:\s+of(?:\s+(?:and\s+)?\p{Lu}[\p{L}'’-]*)+?)?|Government(?:\s+of(?:\s+\p{Lu}[\p{L}'’-]*)+?)?|Foundation))\s+(?:(?<=University\s+)(?!of\b|Institute|College|School|Cent(?:er|re)|Foundation|Medical)\p{Lu}[\p{L}'’-]*|Masters?|Master's|PhD|MBA|Doctoral|Graduate|Postgraduate|Undergraduate|Global|International|Excellence|Merit|Research|CSC)\b.*$/u;

function fromLabel(text) {
  for (const [, separator, value] of text.matchAll(LABEL)) {
    // Không có dấu hai chấm hay xuống dòng thì phần sau phải viết hoa: "Provider DAAD", không phải "provided by the office"
    const isLabel = /[:\n]/.test(separator) || /^\p{Lu}/u.test(value);
    const name = isLabel && /^[^\p{Ll}]/u.test(value) ? cleanName(value) : null;
    if (name) return name;
  }
  return null;
}

function titlePrefix(title) {
  const prefix = title.match(TITLE_PREFIX)?.[1] ?? '';
  const name = NOT_A_NAME.test(prefix) ? null : trimGeneric(prefix);
  // "Australia Awards" → "Australia": tên nước không phải đơn vị cấp
  return canonicalCountry(name) ? null : cleanName(name?.replace(PROGRAMME_TAIL, '$1'));
}

/**
 * Thứ tự tin cậy: nhãn trong bài → câu "… is funded by …" → tên tổ chức trong tiêu đề. Không chắc thì provider null để AI điền.
 * providerGuess: đầu tiêu đề không giống tên tổ chức ("Chevening", "Global Futures"), chỉ dùng khi AI cũng không biết (toRow.js).
 */
function findProvider(post) {
  const text = post.contentText;
  const allowed = (name) => (name && !isOnlyInstructed(`${post.title}\n${text}`, name) ? name : null);
  const prefix = allowed(titlePrefix(post.title));
  const isOrganization = prefix !== null && ORGANIZATION.test(prefix);
  const statedBy = text.match(SENTENCE);
  const stated = fromLabel(text) ?? cleanName(statedBy?.[1] ?? statedBy?.[2]);
  const inTitle = isOrganization ? prefix : cleanName(post.title.match(TITLE_AT)?.[1]);

  return { provider: allowed(stated) ?? allowed(inTitle), providerGuess: prefix };
}

export { cleanName, isOnlyInstructed, findProvider };
