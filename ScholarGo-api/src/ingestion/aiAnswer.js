import { canonicalCountry } from '~/utils/scholarship/scholarshipVocabulary.js';
import { findCountries } from './countries.js';
import { isDateMentioned, parseAiDate } from './deadline.js';
import { degreesIn } from './degree.js';
import { cleanName, isOnlyInstructed } from './provider.js';
import { cleanField } from './requirements.js';

/** BƯỚC 3 (AI) — Đọc câu trả lời của Gemini và điền vào chỗ trống. Giá trị nào không hợp lệ thì bỏ, coi như AI không biết. */

const KNOWN_KEYS = ['country', 'degree', 'provider', 'deadline', 'field'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasKnownKey = (value) => isObject(value) && KNOWN_KEYS.some((key) => key in value);

/** Vị trí dấu } đóng object bắt đầu ở `start`, -1 nếu câu trả lời bị cắt giữa chừng. */
function closingBrace(text, start) {
  let depth = 0;
  let inString = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i;
  }
  return -1;
}

/**
 * Object JSON đầu tiên đọc được trong câu trả lời (Gemini hay bọc ```json, nói thêm chữ, hoặc bọc trong {"result": …}).
 * Không có object nào → null; có mà hỏng hết → ném lỗi để tính là một lần AI lỗi.
 */
function parseAnswer(text) {
  let parseError = null;
  let start = text.indexOf('{');

  while (start !== -1) {
    const end = closingBrace(text, start);
    if (end === -1) break;
    try {
      const answer = JSON.parse(text.slice(start, end + 1));
      return hasKnownKey(answer) ? answer : Object.values(answer).find(hasKnownKey) ?? answer;
    } catch (error) {
      parseError = error; // "{country}" trong lời dẫn: thử object kế tiếp
    }
    start = text.indexOf('{', end + 1);
  }

  if (parseError) throw parseError;
  return null;
}

// "Germany, France" là nhiều nước: không chọn đại một nước
function readCountry(value) {
  if (typeof value !== 'string') return null;
  const names = findCountries(value).map(({ name }) => name);
  return canonicalCountry(value) ?? (names.length === 1 ? names[0] : null);
}

function readDegree(value) {
  const found = typeof value === 'string' ? degreesIn(value) : [];
  return found.length === 1 ? found[0] : null;
}

function readProvider(value, post) {
  const name = cleanName(value);
  return name && !isOnlyInstructed(`${post.title}\n${post.contentText}`, name) ? name : null;
}

// AI hay viết thường cả câu ("science and technology"): viết hoa chữ đầu trước khi kiểm như tên ngành trong bài
function readField(value) {
  if (typeof value !== 'string') return null;
  const field = value.trim();
  return cleanField(field.charAt(0).toUpperCase() + field.slice(1));
}

function readDeadline(value, { post, now }) {
  const date = parseAiDate(value, { now });
  return date && isDateMentioned(date, `${post.title}\n${post.contentText}`) ? date : null;
}

/** Chỉ điền chỗ luật chữ để trống, không ghi đè. Bài nhận nhiều bậc (degreeMultiple), nhiều nước (countryMultiple) thì giữ nguyên. */
function mergeGaps(info, ai, { post, now }) {
  const merged = { ...info, aiAnswered: true };
  if (!merged.countryMultiple) merged.country ??= readCountry(ai.country);
  merged.provider ??= readProvider(ai.provider, post);
  const field = readField(ai.field);
  if (field && !merged.fieldOfStudy) merged.fieldOfStudy = field;
  if (!merged.deadline && !merged.deadlineOpenEnded && typeof ai.deadline === 'string') merged.deadline = readDeadline(ai.deadline, { post, now });

  const degree = readDegree(ai.degree);
  if (degree && !merged.degreeKnown && !merged.degreeMultiple) {
    Object.assign(merged, { degree, degreeKnown: true, degreeSource: 'ai' });
  }
  return merged;
}

export { parseAnswer, mergeGaps };
