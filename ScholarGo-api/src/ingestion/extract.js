import { findCountries, findCountry } from './countries.js';
import { findDeadline, parseDeadline } from './deadline.js';
import { findDegree } from './degree.js';
import { findProvider } from './provider.js';
import { extractRequirements } from './requirements.js';

/**
 * BƯỚC 3 — Đọc nội dung bài, tìm thông tin học bổng bằng luật chữ (regex). Miễn phí, không gọi AI.
 * Chỗ nào không chắc thì để null; aiExtract.js (nếu bật) chỉ điền chỗ trống nên điền sai ở đây là AI không sửa được.
 *
 * extractInfo(post) trả về `info`:
 *   { deadline, deadlineStated, deadlineOpenEnded, degree, degreeKnown, degreeSource, degreeMultiple, country, countryMultiple, provider, providerGuess, coverage, language, minGpa, minIelts,
 *     fieldOfStudy, nationalities, maxAge }
 * Mỗi phần khó nằm ở file riêng: deadline.js, degree.js, provider.js, requirements.js (ngành, quốc tịch, tuổi).
 */
function extractInfo(post, { now }) {
  const text = `${post.title}\n${post.contentText}`;
  return {
    ...findDeadline(text, { now }),
    ...findDegree(post),
    ...findStudyCountry(post),
    ...findProvider(post),
    coverage: findCoverage(text),
    language: 'English',
    minGpa: findMinGpa(text),
    minIelts: findMinIelts(text),
    ...extractRequirements(text),
  };
}

/* ───────────── Nước đến học ───────────── */

// Nhãn trong bài: "Study in: Japan", "Host country: ...", "Location of the Opportunity\nJapan".
// Chỉ [ \t] quanh một lần xuống dòng, không xếp nhiều \s* liền nhau: \s* chồng nhau làm regex chạy mãi (ReDoS)
const COUNTRY_LABEL = /\b(?:study in|host countr(?:y|ies)|country of study|location(?:[ \t]+of[ \t]+(?:the[ \t]+)?(?:opportunity|study|program(?:me)?|scholarship))?)([ \t]*:?[ \t]*\r?\n?[ \t]*)(?=([^\r\n]{2,80}))/gi;
const COUNTRY_HEADING = /^[ \t]*study in[ \t]+([^\r\n]{2,30})$/gim;
const MIN_LISTED_COUNTRIES = 3;
// Phần "for Vietnam and Thailand Students" trong tiêu đề là người được đăng ký, không phải nước đến học
const ELIGIBLE_IN_TITLE = /\bfor\b(?:(?!\b(?:in|at|study)\b)[^|:(])*?\b(?:students?|applicants?|citizens?|nationals?|graduates?)\b(?:\s+(?:from|of)\s+(?:(?!\b(?:in|at|to)\b)[^|:(])*)?/gi;

/**
 * Thứ tự tin cậy: nhãn trong bài → tiêu đề → gợi ý từ chuyên mục.
 * Nhãn hay chuyên mục nêu nhiều nước ("Study in: USA, Europe, Japan") thì country null và countryMultiple true: đã biết là nhiều nước,
 * không chọn đại nước đầu tiên và không hỏi AI.
 * Chuyên mục để cuối vì có trang dùng chuyên mục cho vùng được đăng ký, không phải nước đến học.
 */
function findStudyCountry(post) {
  // Bài liệt kê mỗi nước một mục "Study in the USA", "Study in China"…
  const headings = [...post.contentText.matchAll(COUNTRY_HEADING)].flatMap(([, value]) => findCountries(value).map(({ name }) => name));
  const listed = [...new Set(headings)];
  if (listed.length >= MIN_LISTED_COUNTRIES) return toCountry(listed);

  for (const [, separator, value] of post.contentText.matchAll(COUNTRY_LABEL)) {
    const [match, ...others] = findCountries(value);
    // Không có dấu hai chấm hay xuống dòng thì tên nước phải đứng ngay sau: "study in Germany", không phải "study in their home country such as India"
    if (match && (/[:\n]/.test(separator) || match.index === 0)) return toCountry([match, ...others].map(({ name }) => name));
  }

  const fromTitle = findCountry(post.title.replace(ELIGIBLE_IN_TITLE, ' '));
  if (fromTitle) return toCountry([fromTitle]);

  const signals = post.signals.filter((signal) => signal.startsWith('country:'));
  return toCountry(signals.map((signal) => signal.slice('country:'.length)));
}

function toCountry(names) {
  return { country: names.length === 1 ? names[0] : null, countryMultiple: names.length > 1 };
}

/* ───────────── Mức tài trợ, GPA, IELTS ───────────── */

// Trả giá trị chuẩn của constants/scholarshipVocabulary.js COVERAGES (trước đây 'Tuition Only' nên bộ lọc "Học phí" không khớp)
function findCoverage(text) {
  if (/full tuition (?:fees? )?only/i.test(text)) return 'Tuition';
  if (/(?<!\bnot )fully[- ]funded|full scholarship|full tuition|full funding|covers? (?:all|full)/i.test(text)) return 'Full';
  if (/tuition (?:fee )?(?:waiver|only)/i.test(text)) return 'Tuition';
  if (/partial (?:scholarship|funding|tuition)/i.test(text)) return 'Partial';
  return null;
}

// "all 4 skills", "minimum 7 years" không phải điểm
function findMinIelts(text) {
  const m = text.match(/IELTS[^\n.]{0,50}?\b([4-9](?:\.[05])?)\b(?!\s*(?:skills?|sections?|years?|%))/i);
  return m ? Number(m[1]) : null;
}

const GPA_SCALE = /\bscale\s+of\s+(\d{1,3})(?:\.0+)?/i;
const GPA_VALUE = /\bGPA\b[^\n.]{0,50}?\b([0-4](?:\.\d{1,2})?)\b(?!\s*(?:recommendation|reference|letter|year|%))(?:\s*(?:\/|out of)\s*(\d{1,3}))?/i;

// Cột min_gpa theo thang 4: bài ghi thang khác thì để trống, không quy đổi
function findMinGpa(text) {
  const line = text.split('\n').find((part) => GPA_VALUE.test(part.replace(GPA_SCALE, ' ')));
  if (!line) return null;

  const [, value, outOf] = line.replace(GPA_SCALE, ' ').match(GPA_VALUE);
  const scale = Number(outOf ?? line.match(GPA_SCALE)?.[1] ?? 4);
  const gpa = Number(value);
  return scale === 4 && gpa > 0 && gpa <= 4 ? gpa : null;
}

export { extractInfo, parseDeadline };
