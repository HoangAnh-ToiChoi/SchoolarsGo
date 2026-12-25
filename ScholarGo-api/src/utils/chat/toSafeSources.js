import {
  CHAT_AI_HISTORY_SOURCES,
  CHAT_AI_SOURCE_DEADLINES,
  CHAT_AI_SOURCE_TITLE_MAX,
  CHAT_AI_SOURCE_URL_MAX,
} from '~/constants/chat.js';
import { vnToday } from '~/utils/deadline.js';
import toDay from '~/utils/chat/toDay.js';
import truncateText from '~/utils/chat/truncateText.js';

const SOURCE_KINDS = new Set(['scholarship', 'handbook', 'programPage']);
const DEADLINE_STATES = new Set(['open', 'closed', 'reopening', 'unknown']);
const DEADLINE_KINDS = new Set(['scholarship', 'admission']);
const SAFE_URL = /^(https?:\/\/|\/(?!\/))/i;
const EXTERNAL_URL = /^https?:\/\//i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toText(value) {
  return typeof value === 'string' ? truncateText(value, CHAT_AI_SOURCE_TITLE_MAX) : '';
}

// Web ghép mã này vào đường dẫn API của nút Lưu (/saved/<id>): chuỗi lạ như "../auth/logout" sẽ gọi sang route khác
function toScholarshipId(value) {
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

// Trang chính thức của học bổng (nút "Trang chính thức" dưới câu trả lời): không có thì bỏ hẳn khóa
function toOfficialUrl(url) {
  if (typeof url !== 'string' || !EXTERNAL_URL.test(url)) return {};
  return { officialUrl: url.slice(0, CHAT_AI_SOURCE_URL_MAX) };
}

// Mốc hạn nộp chatbot lấy thẳng từ dữ liệu, không qua model. Chatbot bản cũ không gửi thì bỏ hẳn các khóa
function toDeadlines(item) {
  if (!DEADLINE_STATES.has(item.deadlineState)) return {};
  const entries = (Array.isArray(item.deadlines) ? item.deadlines : [])
    .filter(entry => entry && DEADLINE_KINDS.has(entry.kind))
    .map(entry => ({ date: toDay(entry.date), kind: entry.kind, appliesTo: toText(entry.appliesTo), note: toText(entry.note) }))
    .filter(entry => entry.date || entry.note);
  const deadlines = keepUsefulDeadlines(entries);
  const hiddenDeadlines = entries.length - deadlines.length;

  return {
    deadlineState: item.deadlineState,
    deadlines,
    checkedAt: toDay(item.checkedAt),
    ...(hiddenDeadlines > 0 && { hiddenDeadlines }),
  };
}

// Quá nhiều mốc thì giữ theo thứ tự: hạn học bổng còn nộp được, hạn trường còn nộp được (gần trước), mốc chưa rõ ngày,
// mốc đã qua (mới trước). Kết quả vẫn theo thứ tự chatbot gửi
function keepUsefulDeadlines(entries) {
  if (entries.length <= CHAT_AI_SOURCE_DEADLINES) return entries;
  const today = vnToday();
  const dated = entries.filter(({ date }) => date).sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = dated.filter(({ date }) => date >= today);
  const past = dated.filter(({ date }) => date < today).reverse();
  const ranked = [
    ...upcoming.filter(({ kind }) => kind === 'scholarship'),
    ...upcoming.filter(({ kind }) => kind !== 'scholarship'),
    ...entries.filter(({ date }) => !date),
    ...past,
  ];
  const kept = new Set(ranked.slice(0, CHAT_AI_SOURCE_DEADLINES));

  return entries.filter(entry => kept.has(entry));
}

/** Thẻ nguồn chatbot gửi → phần an toàn để lưu và hiện: tối đa 10 nguồn, url chỉ http(s) hoặc đường dẫn nội bộ, kind trong danh sách, mã học bổng phải là UUID. */
function toSafeSources(data) {
  if (!Array.isArray(data)) return [];
  return data
    .filter(item => item && SOURCE_KINDS.has(item.kind) && typeof item.url === 'string' && SAFE_URL.test(item.url))
    .slice(0, CHAT_AI_HISTORY_SOURCES)
    .map(item => ({
      n: Number.isInteger(item.n) ? item.n : null,
      title: truncateText(String(item.title ?? ''), CHAT_AI_SOURCE_TITLE_MAX),
      url: item.url.slice(0, CHAT_AI_SOURCE_URL_MAX),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : null,
      kind: item.kind,
      scholarshipId: toScholarshipId(item.scholarshipId),
      ...toOfficialUrl(item.officialUrl),
      ...toDeadlines(item),
    }));
}

export default toSafeSources;
