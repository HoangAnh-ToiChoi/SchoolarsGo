import { UNKNOWN_COUNTRY } from '~/constants/scholarshipVocabulary.js';
import { isDeadlineOpen, toStoredDeadline } from '~/utils/deadline.js';
import { toCountryValue, toCoverageValue } from '~/utils/scholarship/scholarshipVocabulary.js';

/**
 * BƯỚC 6 — Gom post + info + điểm thành một dòng đúng cột của bảng `scholarships`.
 * Giá trị sai thì đổi về giá trị an toàn ('Unknown', 'International', 'Any'), không để lỗi cả lô.
 * Hạn nộp, nước, mức tài trợ ghi ở dạng chuẩn chung với admin (utils/deadline.js, utils/scholarship/scholarshipVocabulary.js).
 */

// Giá trị ghi khi không tìm ra (cột NOT NULL). save.js dựa vào đây để không ghi đè dữ liệu cũ bằng "không rõ"
const UNKNOWN_PROVIDER = 'Unknown';

const VALID_DEGREES = new Set(['Bachelor', 'Master', 'PhD', 'Any']);

function toRow({ post, info, score, now }) {
  // 'YYYY-MM-DD' (chuỗi, không phải Date): pg không đổi theo múi giờ máy chạy
  const deadline = toStoredDeadline(info.deadline);
  const country = toCountryValue(info.country);
  const degree = VALID_DEGREES.has(info.degree) ? info.degree : 'Any';

  return {
    title: truncate(cleanTitle(post.title), 500),
    provider: truncate(info.provider || info.providerGuess || UNKNOWN_PROVIDER, 255),
    provider_guessed: !info.provider, // không phải cột: save.js không để tên đoán từ tiêu đề đè lên tên cũ dùng được
    country: truncate(country || UNKNOWN_COUNTRY, 100),
    country_multiple: info.countryMultiple === true, // không phải cột: save.js cần để biết "nhiều nước" khác "không tìm ra"
    // không phải cột: false = chưa tìm được hạn mà AI cũng chưa đọc bài, save.js giữ hạn cũ
    deadline_checked: Boolean(info.deadline || info.deadlineOpenEnded || info.aiAnswered),
    degree,
    degree_source: degree === 'Any' ? null : (info.degreeSource ?? null),
    coverage: truncate(toCoverageValue(info.coverage), 255),
    deadline,
    language: truncate(info.language || 'English', 50),
    min_gpa: info.minGpa ?? null,
    min_ielts: info.minIelts ?? null,
    // Yêu cầu xét điều kiện (B15): null = bài không ghi, xét điều kiện báo "Chưa rõ"
    field_of_study: truncate(info.fieldOfStudy, 255),
    eligible_nationalities: info.nationalities ?? null,
    max_age: info.maxAge ?? null,
    summary: truncate(post.excerpt, 1000),
    source: truncate(post.sourceName, 100),
    source_url: truncate(post.link, 2048),
    source_priority: post.priority,
    published_at: post.publishedAt,
    relevance_score: score,
    dedup_key: dedupKey(post.title),
    is_active: isDeadlineOpen(deadline, now),
    is_featured: false,
  };
}

// Đuôi quảng cáo hay gặp ở tiêu đề: "... | Fully Funded", "... | Study in Malaysia", "... | Step-by-Step Guide"
const TITLE_TAIL = /\s*\|\s*(?:fully funded|funded|study in [\w ]+|apply[^|]*|step[- ]by[- ]step[^|]*|how to[^|]*)\s*$/i;

/** Bỏ các đuôi quảng cáo (có thể nhiều đuôi nối nhau). */
function cleanTitle(title) {
  let out = title;
  for (let previous = null; previous !== out; ) {
    previous = out;
    out = out.replace(TITLE_TAIL, '');
  }
  return out.trim() || title;
}

// Những từ không giúp phân biệt hai học bổng với nhau
const STOP_WORDS = new Set([
  'scholarship', 'scholarships', 'programme', 'programmes', 'program', 'programs',
  'fully', 'funded', 'apply', 'now', 'open', 'applications', 'application',
  'for', 'the', 'in', 'at', 'of', 'and', 'to', 'a', 'an', 'international', 'students', 'student',
  'hoc', 'bong', // "học bổng" sau khi bỏ dấu
]);

// Đuôi sau " - " chỉ là lời kêu gọi / hạn nộp, không phân biệt học bổng: "... - Apply by December 1, 2026".
// Đuôi khác giữ lại: "MEXT 2027 - University Recommendation" và "... - Embassy Recommendation" là hai học bổng.
const NOISE_TAIL = /\s+[-–—]\s+(?:apply|deadline|fully funded|funded|how to|step[- ]by[- ]step|applications?|now open|open|call for)\b.*$/i;

// Bỏ dấu tiếng Việt trước khi lọc ký tự: "Học bổng" → "hoc bong" (trước đây thành "h-c-b-ng")
function toAscii(text) {
  const unaccented = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return unaccented.replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

/**
 * Khoá chống trùng: cùng một học bổng đăng ở hai trang (hoặc hai năm) cho cùng một khoá.
 * "Swedish Institute Scholarship 2027 | Fully Funded" và "Swedish Institute Scholarships 2026/2027"
 * đều thành "swedish-institute". Kỳ năm sau cùng khoá với kỳ trước: save.js làm mới dòng cũ đã quá hạn.
 * Tiêu đề chỉ toàn từ chung chung ("Fully Funded Scholarships 2026") → null: không chống trùng theo khoá.
 */
function dedupKey(title) {
  const head = String(title).split(/\s+\|\s+/)[0]; // bỏ đuôi sau " | "
  const withoutTail = toAscii(head).replace(NOISE_TAIL, '');
  const lowered = withoutTail.toLowerCase();
  const withoutYears = lowered.replace(/\b20\d{2}(?:\s*[/-]\s*(?:20)?\d{2})?\b/g, ' '); // bỏ năm: 2027, 2026/2027, 2026-27
  const cleaned = withoutYears.replace(/[^a-z0-9\s]/g, ' ');
  const words = cleaned.split(/\s+/).filter((w) => w && !STOP_WORDS.has(w));
  const key = words.join('-').slice(0, 200);

  return key || null;
}

/** Cắt chuỗi cho vừa cột; null/undefined giữ là null (không thành chuỗi "null"). */
function truncate(value, max) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text.length > max ? text.slice(0, max) : text;
}

export { UNKNOWN_PROVIDER, toRow, cleanTitle, dedupKey };