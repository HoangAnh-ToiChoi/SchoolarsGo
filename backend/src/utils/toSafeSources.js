import {
  CHAT_AI_HISTORY_SOURCES,
  CHAT_AI_SOURCE_DEADLINES,
  CHAT_AI_SOURCE_TITLE_MAX,
  CHAT_AI_SOURCE_URL_MAX,
} from '~/constants/chat.js';

const SOURCE_KINDS = new Set(['scholarship', 'handbook', 'programPage']);
const DEADLINE_STATES = new Set(['open', 'closed', 'reopening', 'unknown']);
const DEADLINE_KINDS = new Set(['scholarship', 'admission']);
const SAFE_URL = /^(https?:\/\/|\/(?!\/))/i;
const EXTERNAL_URL = /^https?:\/\//i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function toDay(value) {
  return typeof value === 'string' && DAY.test(value) ? value : null;
}

function toText(value) {
  return typeof value === 'string' ? value.slice(0, CHAT_AI_SOURCE_TITLE_MAX) : '';
}

// Trang chính thức của học bổng (nút "Trang chính thức" dưới câu trả lời): không có thì bỏ hẳn khóa
function toOfficialUrl(url) {
  if (typeof url !== 'string' || !EXTERNAL_URL.test(url)) return {};
  return { officialUrl: url.slice(0, CHAT_AI_SOURCE_URL_MAX) };
}

// Mốc hạn nộp chatbot lấy thẳng từ dữ liệu, không qua model. Chatbot bản cũ không gửi thì bỏ hẳn các khóa
function toDeadlines(item) {
  if (!DEADLINE_STATES.has(item.deadlineState)) return {};
  const deadlines = (Array.isArray(item.deadlines) ? item.deadlines : [])
    .filter(entry => entry && DEADLINE_KINDS.has(entry.kind))
    .slice(0, CHAT_AI_SOURCE_DEADLINES)
    .map(entry => ({ date: toDay(entry.date), kind: entry.kind, appliesTo: toText(entry.appliesTo), note: toText(entry.note) }))
    .filter(entry => entry.date || entry.note);
  return { deadlineState: item.deadlineState, deadlines, checkedAt: toDay(item.checkedAt) };
}

/** Thẻ nguồn chatbot gửi → phần an toàn để lưu và hiện: tối đa 10 nguồn, url chỉ http(s) hoặc đường dẫn nội bộ, kind trong danh sách. */
function toSafeSources(data) {
  if (!Array.isArray(data)) return [];
  return data
    .filter(item => item && SOURCE_KINDS.has(item.kind) && typeof item.url === 'string' && SAFE_URL.test(item.url))
    .slice(0, CHAT_AI_HISTORY_SOURCES)
    .map(item => ({
      n: Number.isInteger(item.n) ? item.n : null,
      title: String(item.title ?? '').slice(0, CHAT_AI_SOURCE_TITLE_MAX),
      url: item.url.slice(0, CHAT_AI_SOURCE_URL_MAX),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : null,
      kind: item.kind,
      scholarshipId: typeof item.scholarshipId === 'string' ? item.scholarshipId : null,
      ...toOfficialUrl(item.officialUrl),
      ...toDeadlines(item),
    }));
}

export default toSafeSources;
