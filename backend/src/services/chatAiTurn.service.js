import {
  CHAT_AI_BASIC_GUIDE,
  CHAT_AI_BASIC_REASONS,
  CHAT_AI_EVENTS,
  CHAT_AI_HISTORY_SOURCES,
  CHAT_AI_MODES,
  CHAT_AI_SOURCE_TITLE_MAX,
  CHAT_AI_SOURCE_URL_MAX,
} from '~/constants/chat.js';
import { chatAi as chatAiErrors } from '~/constants/errors.js';
import chatAiModel from '~/models/chatAi.model.js';
import chatAiService from '~/services/chatAi.service.js';
import chatService from '~/services/chat.service.js';
import chatbotClient from '~/services/chatbotClient.service.js';

const FORWARDED_EVENTS = new Set(CHAT_AI_EVENTS);
const BUSY_CODES = new Set([chatAiErrors.CHATBOT_QUEUE_FULL.code, chatAiErrors.CHATBOT_LLM_LIMITED.code]);
const SOURCE_KINDS = new Set(['scholarship', 'handbook', 'programPage']);
const SAFE_URL = /^(https?:\/\/|\/(?!\/))/i;
const EXTERNAL_URL = /^https?:\/\//i;

// Tối đa 10 nguồn; url chỉ http(s) hoặc đường dẫn nội bộ; kind trong danh sách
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
    }));
}

// Trang chính thức của học bổng (nút "Trang chính thức" dưới câu trả lời): không có thì bỏ hẳn khóa
function toOfficialUrl(url) {
  if (typeof url !== 'string' || !EXTERNAL_URL.test(url)) return {};
  return { officialUrl: url.slice(0, CHAT_AI_SOURCE_URL_MAX) };
}

/**
 * Trả lời một lượt đã chuẩn bị (chatAi.service.startTurn) qua SSE. `stream` = { send(event, data), signal }.
 * Người dùng chưa đồng ý dùng AI (`turn.consented` false) → luôn chế độ cơ bản, lý do `noConsent`.
 * Laptop trả lời được → chuyển nguyên sự kiện, Express phát `mode` "ai" khi có sự kiện đầu tiên.
 * Laptop tắt / lỗi kết nối / 8 s không nhận được gì (`offline`) hoặc hàng đợi đầy (`busy`) → chế độ cơ bản (chat.service regex).
 * Laptop hỏng khi chưa có chữ nào (báo lỗi, đứt kết nối, im lặng) → cũng về chế độ cơ bản, dù đã phát `mode` "ai" và vài
 * `step`: `busy` khi LLM hết hạn mức, còn lại `offline`. Đã có chữ thì giữ phần đã có và báo lỗi.
 * Chế độ cơ bản phát `mode` dạng `{ mode: 'basic', reason }` để FE hiện đúng nhãn.
 * Luôn kết thúc bằng `done { conversationId, intent, messageId }` sau khi đã lưu câu trả lời.
 */
class ChatAiTurnService {
  async run(turn, stream, options = {}) {
    // try/catch có chủ ý: SSE đã mở nên lỗi (vd. lưu DB) không thành response lỗi được, phải thành sự kiện `error`
    try {
      // Chưa đồng ý dùng AI: chỉ chế độ cơ bản, không gọi laptop
      const reply = turn.consented
        ? await this.#askChatbot(turn, stream, options)
        : { basicReason: CHAT_AI_BASIC_REASONS.noConsent };
      const answer = reply.basicReason ? await this.#answerBasic(turn, stream, reply.basicReason) : reply;
      await this.#finish(turn, answer, stream);
    } catch (err) {
      console.error('[ChatAi] lượt chat lỗi:', err.message);
      stream.send('error', this.#errorData(chatAiErrors.STREAM_FAILED));
      // done luôn là sự kiện cuối để FE biết lượt đã kết thúc (chưa lưu được nên không có messageId)
      stream.send('done', { conversationId: turn.conversationId, intent: null, messageId: null });
    } finally {
      chatAiService.endTurn(turn.userId);
    }
  }

  // { basicReason } = laptop chưa trả lời được chữ nào: nơi gọi dùng chế độ cơ bản
  async #askChatbot(turn, stream, { silenceMs }) {
    const answer = { mode: CHAT_AI_MODES.ai, content: '', sources: [], intent: null, incomplete: false, done: false };
    const onEvent = (event, data) => this.#onEvent(event, data, answer, stream);
    const result = await chatbotClient.streamChat({
      userId: turn.userId,
      payload: this.#payload(turn),
      signal: stream.signal,
      onEvent,
      silenceMs,
    });
    if (!result.started) return { basicReason: this.#basicReason(result.reason) };
    if (!answer.content) return { basicReason: this.#basicReason(answer.errorCode) };

    if (result.interrupted || !answer.done) this.#markBroken(answer, stream);
    return answer;
  }

  #onEvent(event, data, answer, stream) {
    if (!answer.started) {
      answer.started = true;
      stream.send('mode', CHAT_AI_MODES.ai);
    }
    if (event === 'mode' || !FORWARDED_EVENTS.has(event)) return;

    if (event === 'token' && typeof data === 'string') answer.content += data;
    if (event === 'sources') {
      // Không tin nguyên văn dữ liệu laptop (url có thể đến từ trang cào về): lọc rồi mới lưu / gửi FE
      answer.sources = toSafeSources(data);
      stream.send(event, answer.sources);
      return;
    }
    if (event === 'error') {
      answer.errorCode = data?.code;
      // Chưa có chữ nào thì không báo lỗi ra FE: lượt này sẽ được trả lời bằng chế độ cơ bản
      if (!answer.content) return;

      // Chỉ chuyển mã dạng HẰNG_SỐ, lời nhắn do Express đặt: không đưa chữ từ laptop thẳng tới người dùng
      answer.incomplete = true;
      const code = typeof data?.code === 'string' && /^[A-Z_]{1,40}$/.test(data.code) ? data.code : chatAiErrors.STREAM_FAILED.code;
      stream.send('error', { code, message: chatAiErrors.STREAM_FAILED.message });
      return;
    }
    if (event === 'done') {
      // `done` phát lại sau khi lưu để kèm messageId
      answer.done = true;
      answer.intent = data?.intent ?? null;
      return;
    }
    stream.send(event, data);
  }

  // Kết nối tới laptop đứt giữa chừng (hoặc stream hết mà không có done): lưu phần đã có, báo FE
  #markBroken(answer, stream) {
    if (answer.incomplete) return;
    answer.incomplete = true;
    stream.send('error', this.#errorData(chatAiErrors.CHATBOT_OFFLINE));
  }

  // Hàng đợi đầy, LLM hết hạn mức: laptop vẫn sống, thử lại sau ít phút là được. Mọi lý do khác coi như không phản hồi
  #basicReason(code) {
    return BUSY_CODES.has(code) ? CHAT_AI_BASIC_REASONS.busy : CHAT_AI_BASIC_REASONS.offline;
  }

  async #answerBasic(turn, stream, reason) {
    const messages = [...turn.history, { role: 'user', content: turn.message }];
    const content = await chatService.chat(messages, { userId: turn.userId, guide: CHAT_AI_BASIC_GUIDE[reason] });

    stream.send('mode', { mode: CHAT_AI_MODES.basic, reason });
    stream.send('token', content);
    return { mode: CHAT_AI_MODES.basic, content, sources: [], intent: null, incomplete: false };
  }

  async #finish(turn, answer, stream) {
    const row = {
      conversation_id: turn.conversationId,
      user_id: turn.userId,
      role: 'assistant',
      content: answer.content,
      sources: answer.sources,
      mode: answer.mode,
      incomplete: answer.incomplete,
    };
    const [saved] = await Promise.all([
      chatAiModel.insertMessage(row),
      chatAiModel.touchConversation(turn.conversationId, turn.userId),
    ]);

    stream.send('done', { conversationId: turn.conversationId, intent: answer.intent, messageId: saved.id });
  }

  // Đúng contracts/chat/chatRequest.json
  #payload(turn) {
    return {
      conversationId: turn.conversationId,
      scholarshipId: turn.scholarshipId ?? null,
      message: turn.message,
      history: turn.history,
      profile: turn.profile,
    };
  }

  #errorData({ code, message }) {
    return { code, message };
  }
}

export default new ChatAiTurnService();
