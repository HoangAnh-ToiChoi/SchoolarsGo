// Chat tạm chạy KHÔNG qua LLM: tìm học bổng trong DB theo bộ lọc rút từ câu hỏi.
// Khi có dịch vụ RAG riêng, chỉ thay phần trả lời trong ChatService (#answer).

import { DAY_MS } from '~/constants/time.js';

const CHAT_MAX_MESSAGES = 50; // client gửi cả phiên; chỉ giữ CHAT_HISTORY_KEPT tin gần nhất
const CHAT_HISTORY_KEPT = 20;
const CHAT_USER_MESSAGE_MAX = 1000;
const CHAT_ANY_MESSAGE_MAX = 4000; // tin của trợ lý (danh sách học bổng) dài hơn tin người dùng
const CHAT_RESULT_LIMIT = 8;
const CHAT_HISTORY_LIMIT = 40;
const CHAT_FILTER_WINDOW = 8; // số tin gần nhất dùng để rút bộ lọc
const CHAT_TOPIC_WINDOW = 4; // số tin gần nhất dùng để đoán câu hỏi có về học bổng không

// `\b` của JS không coi chữ có dấu là chữ ("sĩ", "úc", "đức" không bao giờ khớp) → tự dựng ranh giới Unicode
function wordPattern(words) {
  return new RegExp(`(?<![\\p{L}\\d])(?:${words.join('|')})(?![\\p{L}\\d])`, 'iu');
}

// Một âm tiết dễ trùng từ thường ("anh" đại từ, "cập nhật", "thẩm mỹ", "phương pháp", "đạo đức", "hàn lâm"):
// chỉ coi là tên nước khi đứng sau từ chỉ nơi chốn; tên đầy đủ ("nhật bản", "hàn quốc") thì khớp luôn
const PLACE_CONTEXT = '(?<=(?:học bổng|du học|ở|sang|tại|bên|nước)\\s)';
function placeWord(word) {
  return `${PLACE_CONTEXT}${word}`;
}

// Giá trị phải khớp cột scholarships.country do ingestion ghi (ingestion/countries.js)
const CHAT_COUNTRY_PATTERNS = [
  { pattern: wordPattern(['úc', 'australia', 'australian']), value: 'Australia' },
  { pattern: wordPattern([placeWord('anh'), 'anh quốc', 'vương quốc anh', 'uk', 'united kingdom', 'britain', 'england']), value: 'United Kingdom' },
  { pattern: wordPattern([placeWord('mỹ'), 'hoa kỳ', 'usa', 'america', 'united states']), value: 'United States' },
  { pattern: wordPattern(['canada', 'canadian']), value: 'Canada' },
  { pattern: wordPattern([placeWord('đức'), 'germany', 'german']), value: 'Germany' },
  { pattern: wordPattern([placeWord('pháp'), 'france', 'french']), value: 'France' },
  { pattern: wordPattern([placeWord('nhật'), 'nhật bản', 'japan', 'japanese']), value: 'Japan' },
  { pattern: wordPattern([placeWord('hàn'), 'hàn quốc', 'korea', 'korean', 'south korea']), value: 'South Korea' },
  { pattern: wordPattern(['singapore']), value: 'Singapore' },
  { pattern: wordPattern(['new zealand', 'nz']), value: 'New Zealand' },
  { pattern: wordPattern(['hà lan', 'netherlands', 'dutch']), value: 'Netherlands' },
  { pattern: wordPattern(['thụy điển', 'sweden', 'swedish']), value: 'Sweden' },
];

const CHAT_DEGREE_PATTERNS = [
  { pattern: wordPattern(['tiến sĩ', 'phd', 'doctorate']), value: 'PhD' },
  { pattern: wordPattern(['thạc sĩ', 'master', 'masters', 'sau đại học']), value: 'Master' },
  { pattern: wordPattern(['đại học', 'cử nhân', 'bachelor', 'undergraduate']), value: 'Bachelor' },
];

const CHAT_TOPIC_PATTERN = /học bổng|scholarship|gợi ý|tìm|recommend|apply|nộp đơn|ứng tuyển|du học/i;
const GPA_NUMBER = '([0-3](?:\\.\\d{1,2})?|4(?:\\.0{1,2})?)(?![.\\d])'; // số ngoài thang 4 (4.5, 8.0) thì bỏ qua
const CHAT_GPA_PATTERNS = [new RegExp(`(?:gpa|điểm)\\s*:?\\s*${GPA_NUMBER}`, 'i'), new RegExp(`${GPA_NUMBER}\\s*(?:gpa|\\/4)`, 'i')];
const CHAT_IELTS_PATTERNS = [/ielts\s*[:\s]?\s*(\d(?:\.\d)?)/i, /(\d(?:\.\d)?)\s*ielts/i, /band\s*(\d(?:\.\d)?)/i];

const CHAT_ROLES = ['user', 'assistant'];
const CHAT_VALIDATION = {
  emptyContent: 'Nội dung tin nhắn không được rỗng',
  messagesRequired: 'messages là bắt buộc',
  messageTooLong: `Tin nhắn không được vượt quá ${CHAT_USER_MESSAGE_MAX} ký tự`,
};
const CHAT_RATE_LIMIT = { max: 20, windowSeconds: 60, message: 'Quá nhiều tin nhắn, vui lòng thử lại sau 1 phút' };

const CHAT_REPLY = {
  found: 'Đây là học bổng phù hợp tìm thấy trong hệ thống:',
  foundFooter: 'Bạn mở trang chi tiết học bổng hoặc website chính thức để xem đầy đủ điều kiện nhé!',
  // Hội thoại hỏi riêng một học bổng (/chatAi có scholarshipId) ở chế độ cơ bản
  about: 'Chế độ cơ bản chưa trả lời riêng từng câu hỏi được. Đây là thông tin của học bổng bạn đang hỏi [1]:',
  aboutFooter: 'Bạn mở trang chi tiết để xem đủ điều kiện và giấy tờ. Muốn tìm học bổng khác, bạn tạo hội thoại mới nhé!',
  aboutClosed: 'Học bổng bạn đang hỏi đã hết hạn hoặc không còn trên ScholarsGo. Muốn tìm học bổng khác, bạn tạo hội thoại mới nhé!',
  notFound: 'Mình chưa tìm thấy học bổng còn hạn khớp với tiêu chí này. Bạn thử bỏ bớt điều kiện (quốc gia, bậc học, GPA, IELTS) nhé.',
  guide:
    'Trợ lý AI đang tạm dừng để nâng cấp. Mình vẫn tìm được học bổng trong hệ thống: hãy hỏi kiểu "học bổng Nhật thạc sĩ GPA 3.2" hoặc "học bổng Úc IELTS 6.5".',
};

// Các mục người hỏi riêng một học bổng cần biết: không có dữ liệu thì câu trả lời ghi "Chưa rõ" (giá trị: thiếu cả số tiền lẫn mức tài trợ)
const CHAT_ABOUT_FIELDS = Object.freeze({ min_gpa: 'GPA tối thiểu', min_ielts: 'IELTS tối thiểu', amount: 'giá trị' });

// ─── Chatbot RAG (/chatAi, docs/plans/ragChatbot.md mục 3, 4, 7) ───
const CHAT_AI_MESSAGE_MAX = 2000; // khớp MAX_MESSAGE_CHARS phía laptop
const CHAT_AI_HISTORY_MESSAGES = 12; // 6 lượt gần nhất (người dùng + trợ lý)
// Laptop nhận body tối đa 64 KB: 12 tin × 1200 ký tự × ~3 byte UTF-8 còn chỗ cho câu hỏi và hồ sơ
const CHAT_AI_HISTORY_CHARS = 1200;
const CHAT_AI_HISTORY_SOURCES = 10; // khớp MAX_SOURCES_PER_TURN phía laptop
const CHAT_AI_SOURCE_TITLE_MAX = 200;
const CHAT_AI_SOURCE_URL_MAX = 2000;
// Mỗi thẻ nguồn hiện tối đa chừng này mốc hạn nộp, phần còn lại gửi số lượng (`hiddenDeadlines`)
const CHAT_AI_SOURCE_DEADLINES = 12;
const CHAT_AI_TITLE_MAX = 80;
const CHAT_AI_CONVERSATION_LIMIT = 50;
const CHAT_AI_MESSAGE_LIMIT = 200;
// Đổi nội dung ô đồng ý thì tăng phiên bản: người đồng ý bản cũ vẫn giữ mốc cũ để đối chiếu
const CHAT_AI_CONSENT_VERSION = '2026-12-22';
// ngrok free chỉ 20.000 request/tháng: chỉ hỏi /health khi có người dùng, cache 60 s, không poll
const CHAT_AI_HEALTH_CACHE_MS = 60 * 1000;
const CHAT_AI_HEALTH_TIMEOUT_MS = 5000;
// Laptop phát `mode` ngay khi nhận tin, rồi cứ 2 s một dòng `: ping`. Hạn chờ byte kế tiếp, tính bằng ms (utils/chat/chatDeadline.js):
// - startMs: chưa quá mốc này từ lúc gửi thì chưa kết luận laptop đã mất;
// - byte cuối tới trước earlyMs: chỉ chờ thêm earlyGapMs, để kịp về chế độ cơ bản trong 10 s từ lúc gửi;
// - byte cuối tới sau đó: lượt đã chậm, chờ gapMs để không ngắt nhầm laptop đang nạp lại model;
// - đã có chữ: không còn về chế độ cơ bản được, chờ textGapMs;
// - totalMs: còn ping nhưng chưa có chữ (vd. LLM treo). Dài hơn lượt đầu phải nạp lại model (p95 18,6 s).
const CHAT_AI_WAIT = Object.freeze({ startMs: 8000, earlyMs: 6500, earlyGapMs: 2800, gapMs: 5000, textGapMs: 8000, totalMs: 30_000 });
// Chỉ chuyển cho FE đúng các sự kiện của hợp đồng (contracts/chat/sse.*.txt)
const CHAT_AI_EVENTS = Object.freeze(['mode', 'queue', 'step', 'token', 'sources', 'metrics', 'done', 'error']);
// Số đo một lượt laptop gửi trong sự kiện `metrics` (contracts/chat/turnMetrics.json): chỉ nhận đúng các khóa này, số ngoài khoảng thì bỏ
const CHAT_AI_METRIC_STAGES = Object.freeze(['queue', 'understand', 'sql', 'rag', 'rerank', 'generate', 'firstToken', 'total']);
const CHAT_AI_METRIC_FOUND = Object.freeze(['sql', 'rag', 'rerank', 'context']);
const CHAT_AI_METRIC_RERANKS = Object.freeze(['none', 'bge']);
// Ai viết câu trả lời: model, code (danh sách viết thẳng từ dữ liệu) hay câu soạn sẵn (chào, từ chối)
const CHAT_AI_METRIC_WRITERS = Object.freeze(['llm', 'code', 'canned']);
// Tên model / bản dữ liệu: chỉ chữ, số và vài dấu nối, không đưa chữ tự do từ laptop tới người dùng
const CHAT_AI_METRIC_NAME = /^[\w.\-/:@]+$/;
const CHAT_AI_METRIC_MAX = Object.freeze({ ms: 10 * 60 * 1000, count: 10_000_000, usd: 100, name: 80 });
const CHAT_AI_MODES = Object.freeze({ ai: 'ai', basic: 'basic' });
// Lý do trả lời chế độ cơ bản, gửi FE trong sự kiện `mode` để hiện đúng nhãn (không phải lúc nào cũng là "AI tắt")
const CHAT_AI_BASIC_REASONS = Object.freeze({ noConsent: 'noConsent', offline: 'offline', busy: 'busy', dailyLimit: 'dailyLimit' });
// Mỗi người tối đa chừng này lượt hỏi AI trong 24 giờ (lượt laptop hỏng không tính), hết thì về chế độ cơ bản. Laptop có thêm trần cho cả hệ thống
const CHAT_AI_DAILY_LIMIT = 60;
const CHAT_AI_DAILY_WINDOW_MS = DAY_MS;
const BASIC_EXAMPLES = 'hãy hỏi kiểu "học bổng Nhật thạc sĩ GPA 3.2" hoặc "học bổng Úc IELTS 6.5".';
// Câu hướng dẫn chế độ cơ bản khi câu hỏi không về học bổng, theo lý do
const CHAT_AI_BASIC_GUIDE = Object.freeze({
  noConsent: `Bạn đang ở chế độ cơ bản vì chưa bật trợ lý AI. Bật trợ lý AI để hỏi tự do và nhận câu trả lời kèm nguồn. Ở chế độ này mình vẫn tìm được học bổng trong hệ thống: ${BASIC_EXAMPLES}`,
  offline: `Trợ lý AI đang tạm tắt. Mình vẫn tìm được học bổng trong hệ thống: ${BASIC_EXAMPLES}`,
  busy: `Trợ lý AI đang bận vì nhiều người hỏi cùng lúc, bạn thử lại sau ít phút nhé. Trong lúc chờ, mình vẫn tìm được học bổng trong hệ thống: ${BASIC_EXAMPLES}`,
  dailyLimit: `Bạn đã dùng hết ${CHAT_AI_DAILY_LIMIT} lượt hỏi AI trong 24 giờ qua, bạn quay lại sau nhé. Trong lúc chờ, mình vẫn tìm được học bổng trong hệ thống: ${BASIC_EXAMPLES}`,
});
const CHAT_AI_RATE_LIMIT = { max: 10, windowSeconds: 60, message: 'Bạn gửi tin quá nhanh, vui lòng thử lại sau một phút.' };

export {
  CHAT_MAX_MESSAGES,
  CHAT_HISTORY_KEPT,
  CHAT_USER_MESSAGE_MAX,
  CHAT_ANY_MESSAGE_MAX,
  CHAT_RESULT_LIMIT,
  CHAT_HISTORY_LIMIT,
  CHAT_FILTER_WINDOW,
  CHAT_TOPIC_WINDOW,
  CHAT_COUNTRY_PATTERNS,
  CHAT_DEGREE_PATTERNS,
  CHAT_TOPIC_PATTERN,
  CHAT_GPA_PATTERNS,
  CHAT_IELTS_PATTERNS,
  CHAT_ROLES,
  CHAT_VALIDATION,
  CHAT_RATE_LIMIT,
  CHAT_REPLY,
  CHAT_ABOUT_FIELDS,
  CHAT_AI_MESSAGE_MAX,
  CHAT_AI_HISTORY_MESSAGES,
  CHAT_AI_HISTORY_CHARS,
  CHAT_AI_HISTORY_SOURCES,
  CHAT_AI_SOURCE_DEADLINES,
  CHAT_AI_SOURCE_TITLE_MAX,
  CHAT_AI_SOURCE_URL_MAX,
  CHAT_AI_TITLE_MAX,
  CHAT_AI_CONVERSATION_LIMIT,
  CHAT_AI_MESSAGE_LIMIT,
  CHAT_AI_CONSENT_VERSION,
  CHAT_AI_HEALTH_CACHE_MS,
  CHAT_AI_HEALTH_TIMEOUT_MS,
  CHAT_AI_WAIT,
  CHAT_AI_EVENTS,
  CHAT_AI_METRIC_STAGES,
  CHAT_AI_METRIC_FOUND,
  CHAT_AI_METRIC_RERANKS,
  CHAT_AI_METRIC_WRITERS,
  CHAT_AI_METRIC_NAME,
  CHAT_AI_METRIC_MAX,
  CHAT_AI_MODES,
  CHAT_AI_BASIC_REASONS,
  CHAT_AI_DAILY_LIMIT,
  CHAT_AI_DAILY_WINDOW_MS,
  CHAT_AI_BASIC_GUIDE,
  CHAT_AI_RATE_LIMIT,
};
