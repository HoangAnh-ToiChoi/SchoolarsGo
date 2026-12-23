// Chatbot /chatAi của bản demo: hội thoại và đồng ý giữ trong bộ nhớ trình duyệt (mất khi tải lại trang).
// Câu trả lời là văn bản minh họa cố định, phát đúng chuỗi sự kiện SSE như Express (contracts/chat/sse.ai.txt).

const DEMO_CONSENT_VERSION = '2026-12-22';
const TITLE_MAX = 80;
const STEPS = ['understand', 'retrieve', 'rerank', 'generate'];
const ANSWER =
  'Đây là câu trả lời minh họa của bản demo, không gọi trợ lý AI thật. ' +
  'Học bổng Chevening yêu cầu tối thiểu 2 năm kinh nghiệm làm việc [1]. ' +
  'Bạn nên chuẩn bị IELTS từ 6.5 trở lên trước khi nộp hồ sơ [2].';
// Chưa đồng ý dùng AI: backend trả lời bằng tra cứu có sẵn (chat.service), không có nguồn
const BASIC_ANSWER =
  'Đây là câu trả lời minh họa ở chế độ cơ bản của bản demo (tra cứu có sẵn, không gửi câu hỏi cho AI). ' +
  'Bạn có thể xem danh sách học bổng ở trang chủ, hoặc bật trợ lý AI để có câu trả lời kèm nguồn.';
const SOURCES = [
  { n: 1, title: 'Chevening Scholarship', url: '/scholarships/chevening-scholarship', updatedAt: '2026-12-01', kind: 'scholarship', scholarshipId: 'd1', officialUrl: 'https://www.chevening.org/', deadlineState: 'unknown', deadlines: [], checkedAt: null },
  { n: 2, title: 'Cẩm nang IELTS › Chuẩn bị', url: 'https://example.org/handbook/ielts', updatedAt: null, kind: 'handbook', scholarshipId: null },
];
const STEP_MS = 250;
const TOKEN_MS = 30;

let consent = { chat: false, shareQuestions: false, version: null, consentedAt: null };
let conversations = [];
let sequence = 0;

const nextId = (prefix) => `${prefix}-${Date.now()}-${(sequence += 1)}`;
const summary = ({ id, title, scholarship_id, created_at, updated_at }) => ({ id, title, scholarship_id, created_at, updated_at });
const notFound = () => ({ error: 'Không tìm thấy hội thoại', status: 404 });

/** Xóa trạng thái demo (chỉ dùng trong test). */
export function resetDemoChatAi() {
  consent = { chat: false, shareQuestions: false, version: null, consentedAt: null };
  conversations = [];
}

/** Giả lập các API JSON của /chatAi. Không phải đường dẫn /chatAi → null. */
export function demoChatAiResponse(method, url, body = {}) {
  if (method === 'GET' && url === '/chatAi/status') return { data: { online: true, queueLength: 0, consent: { ...consent } } };

  if (method === 'PUT' && url === '/chatAi/consent') {
    const chat = body.chat === true;
    consent = {
      chat,
      shareQuestions: chat && body.shareQuestions === true,
      version: chat ? DEMO_CONSENT_VERSION : null,
      consentedAt: chat ? new Date().toISOString() : null,
    };
    return { data: { ...consent } };
  }

  if (method === 'GET' && url === '/chatAi/conversations') {
    const sorted = [...conversations].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return { data: sorted.map(summary) };
  }

  const match = url.match(/^\/chatAi\/conversations\/([\w-]+)$/);
  if (!match) return null;
  const conversation = conversations.find((c) => c.id === match[1]);
  if (!conversation) return notFound();

  if (method === 'GET') return { data: { ...summary(conversation), messages: conversation.messages.map((m) => ({ ...m })) } };
  if (method === 'DELETE') {
    conversations = conversations.filter((c) => c.id !== conversation.id);
    return { data: null };
  }
  return null;
}

function findOrCreateConversation({ conversationId, scholarshipId, message }) {
  if (conversationId) return conversations.find((c) => c.id === conversationId) ?? null;

  const now = new Date().toISOString();
  const conversation = { id: nextId('demo-conv'), title: message.slice(0, TITLE_MAX), scholarship_id: scholarshipId ?? null, created_at: now, updated_at: now, messages: [] };
  conversations.push(conversation);
  return conversation;
}

const message = (role, content, extra = {}) => ({
  id: nextId('demo-msg'),
  role,
  content,
  sources: [],
  mode: null,
  incomplete: false,
  created_at: new Date().toISOString(),
  ...extra,
});

/**
 * Một lượt hỏi của bản demo: lưu câu hỏi (cùng clientMessageId thì không lưu lại) + câu trả lời minh họa,
 * trả danh sách sự kiện SSE theo đúng thứ tự Express phát. Lỗi trước khi mở stream → { error, status, code }.
 * Chưa đồng ý dùng AI → chế độ cơ bản như backend (mode basic lý do noConsent, một token, không nguồn).
 */
export function buildDemoChatTurn(body) {
  const conversation = findOrCreateConversation(body);
  if (!conversation) return { ...notFound(), code: 'CONVERSATION_NOT_FOUND' };

  const asked = body.clientMessageId && conversation.messages.some((m) => m.clientMessageId === body.clientMessageId);
  if (!asked) conversation.messages.push(message('user', body.message, { clientMessageId: body.clientMessageId ?? null }));
  const reply = consent.chat
    ? message('assistant', ANSWER, { sources: SOURCES, mode: 'ai' })
    : message('assistant', BASIC_ANSWER, { mode: 'basic' });
  conversation.messages.push(reply);
  conversation.updated_at = reply.created_at;

  if (!consent.chat) {
    return {
      events: [
        { event: 'mode', data: { mode: 'basic', reason: 'noConsent' } },
        { event: 'token', data: BASIC_ANSWER },
        { event: 'done', data: { conversationId: conversation.id, intent: null, messageId: reply.id } },
      ],
    };
  }

  const tokens = ANSWER.split(/(?<= )/).map((word) => ({ event: 'token', data: word }));
  return {
    events: [
      { event: 'mode', data: 'ai' },
      ...STEPS.map((step) => ({ event: 'step', data: step })),
      ...tokens,
      { event: 'sources', data: SOURCES },
      { event: 'done', data: { conversationId: conversation.id, intent: 'hybrid', messageId: reply.id } },
    ],
  };
}

const pause = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(Object.assign(new Error('Đã hủy'), { name: 'AbortError' }));
    });
  });

/** Thay cho fetch + SSE ở chatAi.service khi VITE_DEMO_MODE=true: phát từng sự kiện có độ trễ như đang stream. */
export async function streamDemoMessage({ body, signal, onEvent }) {
  await pause(STEP_MS, signal);
  const turn = buildDemoChatTurn(body);
  if (turn.error) throw Object.assign(new Error(turn.error), { status: turn.status, code: turn.code });

  for (const { event, data } of turn.events) {
    await pause(event === 'step' ? STEP_MS : TOKEN_MS, signal);
    onEvent(event, data);
  }
}
