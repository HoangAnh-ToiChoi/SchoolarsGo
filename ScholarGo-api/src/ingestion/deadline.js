import { vnToday } from '~/utils/deadline.js';

/**
 * BƯỚC 3 (hạn nộp) — Tìm hạn nộp trong bài bằng luật chữ. Kết quả là ngày lịch 'YYYY-MM-DD'
 * (hạn tới hết ngày đó giờ VN, xem utils/deadline.js).
 */

/* ───────────── Đọc ngày ───────────── */

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const YEAR = '(\\d{4}|\'\\d{2})(?!\\d)';
const DAY = '(?<!\\d)(\\d{1,2})';

// Thứ tự quan trọng: "20 December 2026" / "20-Dec-2026", "December 20, 2026", "2026-12-20", "15/01/2027", "15 tháng 1 năm 2027", "December 2026"
const DATE_KINDS = [
  [`${DAY}(?:st|nd|rd|th)?[\\s-]+(?:of\\s+)?${MONTH}\\.?,?[\\s-]+${YEAR}`, ([day, month, year]) => makeDate(toYear(year), monthIndex(month), Number(day))],
  [`${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+${YEAR}`, ([month, day, year]) => makeDate(toYear(year), monthIndex(month), Number(day))],
  ['(?<!\\d)(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})(?!\\d)', ([year, month, day]) => makeDate(Number(year), Number(month) - 1, Number(day))],
  [`${DAY}([-/.])(\\d{1,2})\\2(\\d{4})(?!\\d)`, ([first, , second, year]) => fromNumbers(Number(first), Number(second), Number(year))],
  [`${DAY}\\s+tháng\\s+(\\d{1,2})(?:\\s+năm|,)?\\s+(\\d{4})`, ([day, month, year]) => makeDate(Number(year), Number(month) - 1, Number(day))],
  [`${MONTH}\\.?,?\\s+${YEAR}`, ([month, year]) => makeDate(toYear(year), monthIndex(month), null)],
];

const toYear = (text) => (text.startsWith('\'') ? 2000 + Number(text.slice(1)) : Number(text));
const monthIndex = (name) => MONTHS[name.slice(0, 3).toLowerCase()];

/** Năm-tháng-ngày → 'YYYY-MM-DD'; ngày không có thật (31/2) → null. Không có ngày thì lấy cuối tháng. */
function makeDate(year, month, day) {
  if (year < 2000 || year > 2100 || month < 0 || month > 11) return null;

  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  if (day !== null && (day < 1 || day > lastDay)) return null;

  const utc = Date.UTC(year, month, day ?? lastDay);
  const iso = new Date(utc).toISOString();
  return iso.slice(0, 10);
}

// "15/01/2027" chỉ có một cách đọc. "04/05/2027" có thể là 4/5 hoặc 5/4 (kiểu Mỹ): không đoán, để AI đọc theo ngữ cảnh
function fromNumbers(first, second, year) {
  if (first === second || first > 12) return makeDate(year, second - 1, first);
  return second > 12 ? makeDate(year, first - 1, second) : null;
}

// Mỗi vị trí chỉ nhận kiểu khớp trước trong DATE_KINDS, nên "45 January 2027" không bị đọc lại thành "January 2027"
function datesIn(snippet) {
  const found = [];
  let rest = snippet;
  for (const [source, read] of DATE_KINDS) {
    const regex = new RegExp(source, 'gi');
    for (const match of rest.matchAll(regex)) {
      found.push({ date: read(match.slice(1)), start: match.index, end: match.index + match[0].length });
    }
    rest = rest.replace(regex, (text) => '_'.repeat(text.length));
  }
  return found.sort((a, b) => a.start - b.start);
}

// "26 Jan/11 Mar/29 Apr 2027": chỉ ngày cuối ghi năm, điền năm cho các ngày đứng trước (cả "15 Jan/Feb 2027")
const SHARED_YEAR = new RegExp(`(\\d{1,2}\\s+)${MONTH}(\\s*(?:/|,|and|&)\\s*(?:\\d{1,2}\\s+)?)${MONTH}\\s+(\\d{4})`, 'gi');

function fillSharedYears(snippet) {
  let current = snippet;
  let previous;
  do {
    previous = current;
    current = current.replace(SHARED_YEAR, (_, day, month, middle, nextMonth, year) => {
      const ownYear = monthIndex(month) > monthIndex(nextMonth) ? Number(year) - 1 : year; // 10 Dec/15 Jan 2027
      return `${day}${month} ${ownYear}${middle}${nextMonth} ${year}`;
    });
  } while (current !== previous);
  return current;
}

/* ───────────── Tìm hạn nộp ───────────── */

// Từ báo hiệu "ngay sau đây là hạn nộp". "offer deadline", "admissions deadline" là hạn của trường, không phải hạn nộp học bổng
const DEADLINE_WORDS = /(?<!\b(?:offer|visa|payment|deposit|admissions?)\s)deadline|apply by|apply before|applications?\s+(?:close|closes|closing|due|are due|must be submitted|period|window)|(?:open|accepted|available)\s+until|closing date|closes? on|due date|due by|last date|submit(?:ted)?\s+(?:by|before)|hạn\s+(?:chót|cuối|nộp)/gi;
// Ngày của việc khác đứng gần chữ "deadline": khai giảng, mở đơn, báo kết quả, phỏng vấn…
const OTHER_EVENT_BEFORE = /\b(?:start|begin|commenc|result|announc|notif|interview|publish|updated|opening|from\b|opens?\b(?!\s+until))/i;
const OTHER_EVENT_AFTER = /^\s*(?:intake|entry|start|admission|academic)/i;
const RANGE_SEPARATOR = /^\s*(?:-|–|to|until|till|through)\s*$/i;
const LOOK_AHEAD_CHARS = 120;
const HEADING_MAX_CHARS = 60;
const NEXT_LINE_DATE_WITHIN = 30;
const MAX_YEARS_AHEAD = 3;

/** Đoạn chữ sau từ báo hiệu: cùng dòng; nếu đó là tiêu đề ("Deadline:") thì lấy dòng ngay dưới khi dòng đó mở đầu bằng ngày. */
function snippetAfter(text, index) {
  const [line, nextLine = ''] = text.slice(index, index + 2 * LOOK_AHEAD_CHARS).split('\n');
  const sameLine = fillSharedYears(line.slice(0, LOOK_AHEAD_CHARS));
  if (line.length > HEADING_MAX_CHARS || datesIn(sameLine).length > 0) return sameLine;

  const below = fillSharedYears(nextLine.slice(0, LOOK_AHEAD_CHARS));
  const first = datesIn(below)[0];
  return first && first.start <= NEXT_LINE_DATE_WITHIN ? below : sameLine;
}

/** Các ngày là hạn nộp trong đoạn: bỏ ngày của việc khác và ngày mở đầu một khoảng ("1 Dec 2026 - 31 Jan 2027"). */
function deadlinesIn(snippet) {
  const found = datesIn(snippet);
  const kept = found.filter(({ date, start, end }, index) => {
    const before = snippet.slice(found[index - 1]?.end ?? 0, start);
    const after = snippet.slice(end, found[index + 1]?.start);
    const startsRange = index + 1 < found.length && RANGE_SEPARATOR.test(after);
    return date && !startsRange && !OTHER_EVENT_BEFORE.test(before) && !OTHER_EVENT_AFTER.test(after);
  });
  return kept.map(({ date }) => date);
}

/** Hạn xa quá 3 năm là đọc nhầm hoặc bài cố tình ghi sai. */
function isTooFar(date, today) {
  return Number(date.slice(0, 4)) > Number(today.slice(0, 4)) + MAX_YEARS_AHEAD;
}

/**
 * Nhiều ngày thì chọn ngày gần nhất còn hạn (>= hôm nay giờ VN); đều đã qua thì chọn ngày muộn nhất (để luật R2 loại bài).
 * Chuỗi 'YYYY-MM-DD' so theo thứ tự chữ đúng bằng thứ tự ngày.
 */
function pickDeadline(dates, now) {
  const today = vnToday(now);
  const candidates = dates.filter((date) => date && !isTooFar(date, today)).sort();
  return candidates.find((date) => date >= today) ?? candidates.at(-1) ?? null;
}

// Dòng "Deadline: …" ở đầu dòng là hạn trang nguồn đã chốt, tin hơn mọi ngày khác trong bài
const DEADLINE_LABEL = /^[ \t]*(?:application[ \t]+)?deadline[ \t]*:[ \t]*([^\n]{1,200})/gim;
// Bài gộp nhiều học bổng ("The deadline differs for each scholarship"): nhãn giữa bài chỉ là hạn của một học bổng trong đó
const MANY_DEADLINES = /\bdeadlines?\b[^.\n]{0,40}\b(?:differs?|var(?:y|ies))\b/i;
const HEADER_CHARS = 500;
const OPEN_ENDED = /^(?:varies|rolling|open (?:all year|year round)|until allocated|no deadline)\b/i;
// "Submit your SI scholarship application … 24 February": ngày của đơn học bổng, khác hạn nộp vào trường đứng cùng dòng nhãn
const SCHOLARSHIP_STEP = new RegExp(`scholarship application[^.\\n]{0,80}?\\b(\\d{1,2})\\s+${MONTH}`, 'gi');

/** Nhãn nêu cả hạn vào trường lẫn hạn học bổng ("15 Jan/24 Feb 2027") thì chỉ giữ ngày của đơn học bổng. */
function scholarshipDates(dates, text) {
  const steps = [...text.matchAll(SCHOLARSHIP_STEP)].map(([, day, month]) => `-${pad(monthIndex(month) + 1)}-${pad(day)}`);
  const matching = dates.filter((date) => steps.some((step) => date.endsWith(step)));
  return matching.length > 0 ? matching : dates;
}

const pad = (number) => String(number).padStart(2, '0');

/**
 * Hạn nộp và mức tin cậy:
 *   deadlineStated     hạn lấy từ dòng "Deadline: <ngày>", kể cả khi đã qua ("6 Nov 2026"): không đi tìm ngày khác trong bài
 *   deadlineOpenEnded  dòng đó ghi "Varies by university", "rolling": không có một hạn chung, để null và không hỏi AI
 */
function findDeadline(text, { now }) {
  const isMany = MANY_DEADLINES.test(text.replace(DEADLINE_LABEL, ' '));
  const matches = [...text.matchAll(DEADLINE_LABEL)].filter(({ index }) => !isMany || index < HEADER_CHARS);
  const labels = matches.map(([, value]) => value);
  const dates = labels.flatMap((label) => deadlinesIn(fillSharedYears(label)));
  if (dates.length > 0) {
    const deadline = pickDeadline(scholarshipDates(dates, text), now);
    if (deadline) return { deadline, deadlineStated: true, deadlineOpenEnded: false };
  }

  const isOpenEnded = labels.length > 0 && labels.every((label) => OPEN_ENDED.test(label));
  const deadline = isOpenEnded ? null : parseDeadline(text, { now });
  // "The application deadline varies depending on the scholarship type" mà không nêu hạn nào: AI dễ lấy nhầm hạn vào trường
  return { deadline, deadlineStated: false, deadlineOpenEnded: isOpenEnded || (!deadline && isMany) };
}

/** Hạn nộp dò theo từ báo hiệu trong cả bài, 'YYYY-MM-DD' hoặc null. */
function parseDeadline(text, { now }) {
  const words = [...text.matchAll(DEADLINE_WORDS)];
  return pickDeadline(words.flatMap(({ index }) => deadlinesIn(snippetAfter(text, index))), now);
}

/** Ngày AI trả về: 'YYYY-MM-DD' (nhận cả '2027/3/1', '2027-03' = cuối tháng). Không có thật hoặc quá xa → null. */
function parseAiDate(text, { now }) {
  const yearMonth = text.trim().match(/^(\d{4})-(\d{1,2})$/);
  if (yearMonth) return pickDeadline([makeDate(Number(yearMonth[1]), Number(yearMonth[2]) - 1, null)], now);
  return pickDeadline(datesIn(text).map(({ date }) => date), now);
}

/** Ngày AI trả về có thật trong bài không ("23 February", "Feb 23", "23/2"; cuối tháng thì chỉ cần nhắc tháng). AI có khi bịa ngày. */
function isDateMentioned(date, text) {
  const [year, month, day] = date.split('-').map(Number);
  const name = Object.keys(MONTHS)[month - 1];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const spelled = `(?<!\\d)0?${day}(?:st|nd|rd|th)?[\\s-]+(?:of\\s+)?${name}|\\b${name}[a-z]*\\.?\\s+0?${day}(?!\\d)`;
  const numeric = `(?<!\\d)(?:0?${day}[-/.]0?${month}|0?${month}[-/.]0?${day}|0?${day}\\s+tháng\\s+0?${month})(?!\\d)`;
  const monthOnly = day === lastDay ? `|\\b${name}|tháng\\s+0?${month}(?!\\d)|(?<!\\d)0?${month}[-/.]${year}` : '';
  return new RegExp(`${spelled}|${numeric}${monthOnly}`, 'i').test(text);
}

/** Vài đoạn nhắc tới hạn nộp nằm sau vị trí `from`, để đưa thêm cho AI khi bài dài bị cắt. */
function deadlineSnippets(text, from, limit) {
  const tail = text.slice(from);
  const words = [...tail.matchAll(DEADLINE_WORDS)].slice(0, limit);
  return words.map(({ index }) => tail.slice(index, index + 2 * LOOK_AHEAD_CHARS));
}

export { findDeadline, parseDeadline, parseAiDate, isDateMentioned, deadlineSnippets };
