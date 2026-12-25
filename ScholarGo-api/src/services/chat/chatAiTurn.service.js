import {
  CHAT_AI_BASIC_GUIDE,
  CHAT_AI_BASIC_REASONS,
  CHAT_AI_DAILY_LIMIT,
  CHAT_AI_EVENTS,
  CHAT_AI_MODES,
} from '~/constants/chat.js';
import { chatAi as chatAiErrors } from '~/constants/errors.js';
import chatAiModel from '~/models/chat/chatAi.model.js';
import chatAiService from '~/services/chat/chatAi.service.js';
import chatService from '~/services/chat/chat.service.js';
import chatbotClient from '~/services/chat/chatbotClient.service.js';
import hasText from '~/utils/chat/hasText.js';
import RecentTurnCounter from '~/utils/chat/recentTurnCounter.js';
import toSafeMetrics from '~/utils/chat/toSafeMetrics.js';
import toSafeSources from '~/utils/chat/toSafeSources.js';

const FORWARDED_EVENTS = new Set(CHAT_AI_EVENTS);
const aiTurns = new RecentTurnCounter();
const BUSY_CODES = new Set([chatAiErrors.CHATBOT_QUEUE_FULL.code, chatAiErrors.CHATBOT_LLM_LIMITED.code]);

/**
 * Trả lời một lượt đã chuẩn bị (chatAi.service.startTurn) qua SSE. `stream` = { send(event, data), signal }.
 * Người dùng chưa đồng ý dùng AI (`turn.consented` false) → luôn chế độ cơ bản, lý do `noConsent` (trợ lý đang tắt thì `offline`);
 * đã hết lượt AI trong 24 giờ (`turn.overDailyLimit`) → lý do `dailyLimit`.
 * Laptop trả lời được → chuyển nguyên sự kiện, Express phát `mode` "ai" khi có sự kiện đầu tiên.
 * Laptop tắt / lỗi kết nối / quá hạn chờ (`offline`, CHAT_AI_WAIT) hoặc hàng đợi đầy (`busy`) → chế độ cơ bản (chat.service regex).
 * Laptop hỏng khi chưa có chữ nào (báo lỗi, đứt kết nối, im lặng, chỉ gửi khoảng trắng) → cũng về chế độ cơ bản, dù đã phát `mode` "ai" và vài
 * `step`: `busy` khi LLM hết hạn mức, còn lại `offline`. Đã có chữ thì giữ phần đã có và báo lỗi.
 * Chế độ cơ bản phát `mode` dạng `{ mode: 'basic', reason }` để FE hiện đúng nhãn; hội thoại hỏi riêng một học bổng thì trả lời về đúng học bổng đó.
 * Lượt có câu trả lời thì trước khi lưu phát `metrics { mode, reason, serverMs, basicMs, sources, chatbot }` của chính lượt này (không lưu DB; mẫu
 * contracts/chat/turnMetricsPage.json): `serverMs` đo từ `options.startedAt` (lúc controller nhận request) tới khi đủ câu trả lời, `basicMs` riêng
 * phần tra cứu theo luật, `sources` là số thẻ nguồn FE nhận được, `chatbot` là số laptop đo đã lọc (utils/chat/toSafeMetrics.js), laptop không gửi thì null.
 * Luôn kết thúc bằng `done { conversationId, intent, messageId }`. Lượt hỏng trước khi có câu trả lời chỉ phát `error` rồi `done`, không có `metrics`.
 */
class ChatAiTurnService {
  async run(turn, stream, options = {}) {
    const startedAt = options.startedAt ?? performance.now();
    // try/catch có chủ ý: SSE đã mở nên lỗi (vd. lưu DB) không thành response lỗi được, phải thành sự kiện `error`
    try {
      // Chưa đồng ý dùng AI hoặc hết lượt trong ngày: chỉ chế độ cơ bản, không gửi câu hỏi tới laptop
      const blocked = await this.#blockedReason(turn);
      const reply = blocked ? { basicReason: blocked } : await this.#askChatbot(turn, stream, options);
      const answer = reply.basicReason ? await this.#answerBasic(turn, stream, reply.basicReason) : reply;
      stream.send('metrics', this.#metrics(answer, startedAt));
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

  // `noConsent` mời bật trợ lý AI, nên trợ lý đang tắt thì báo `offline`: bật xong người dùng vẫn chỉ nhận "đang tắt"
  async #blockedReason(turn) {
    if (!turn.consented) {
      const { online } = await chatbotClient.getStatus();
      return online ? CHAT_AI_BASIC_REASONS.noConsent : CHAT_AI_BASIC_REASONS.offline;
    }
    const isOver = turn.overDailyLimit || aiTurns.count(turn.userId) >= CHAT_AI_DAILY_LIMIT;
    return isOver ? CHAT_AI_BASIC_REASONS.dailyLimit : null;
  }

  // { basicReason } = laptop chưa trả lời được chữ nào: nơi gọi dùng chế độ cơ bản
  async #askChatbot(turn, stream, { limits }) {
    const answer = { mode: CHAT_AI_MODES.ai, content: '', sources: [], intent: null, incomplete: false, done: false };
    const onEvent = (event, data) => this.#onEvent(event, data, answer, stream);
    const result = await chatbotClient.streamChat({
      userId: turn.userId,
      payload: this.#payload(turn),
      signal: stream.signal,
      onEvent,
      limits,
    });
    if (!result.started) return { basicReason: this.#basicReason(result.reason) };

    const isAnswered = hasText(answer.content);
    // Laptop hỏng không phải lỗi của người dùng nên không trừ lượt. Người dùng tự ngắt thì vẫn trừ, kẻo lách được trần
    if (isAnswered || stream.signal.aborted) aiTurns.add(turn.userId);
    if (!isAnswered) return { basicReason: this.#basicReason(answer.errorCode) };

    if (!answer.done) this.#markBroken(answer, stream);
    return answer;
  }

  #onEvent(event, data, answer, stream) {
    if (!answer.started) {
      answer.started = true;
      stream.send('mode', CHAT_AI_MODES.ai);
    }
    if (event === 'mode' || !FORWARDED_EVENTS.has(event)) return;

    if (event === 'token') {
      this.#onToken(data, answer, stream);
      return;
    }
    if (event === 'sources') {
      // Không tin nguyên văn dữ liệu laptop (url có thể đến từ trang cào về): lọc rồi mới lưu / gửi FE
      answer.sources = toSafeSources(data);
      stream.send(event, answer.sources);
      return;
    }
    if (event === 'metrics') {
      // Giữ lại, phát cùng số đo của Express ở cuối lượt
      answer.chatbot = toSafeMetrics(data);
      return;
    }
    if (event === 'error') {
      answer.errorCode = data?.code;
      // Chưa có chữ nào thì không báo lỗi ra FE: lượt này sẽ được trả lời bằng chế độ cơ bản
      if (!hasText(answer.content)) return;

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

  // Giữ khoảng trắng đầu lại tới khi có chữ: chỉ có khoảng trắng thì lượt này về chế độ cơ bản, FE không được thấy
  #onToken(data, answer, stream) {
    if (typeof data !== 'string') return;
    const hadText = hasText(answer.content);
    answer.content += data;
    if (hasText(answer.content)) stream.send('token', hadText ? data : answer.content);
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
    const startedAt = performance.now();
    const { content, sources = [] } = turn.scholarshipId
      ? await chatService.answerAbout(turn.scholarshipId)
      : { content: await chatService.chat(messages, { userId: turn.userId, guide: CHAT_AI_BASIC_GUIDE[reason] }) };
    const basicMs = Math.round(performance.now() - startedAt);

    stream.send('mode', { mode: CHAT_AI_MODES.basic, reason });
    stream.send('token', content);
    if (sources.length > 0) stream.send('sources', sources);
    return { mode: CHAT_AI_MODES.basic, reason, basicMs, content, sources, intent: null, incomplete: false };
  }

  #metrics(answer, startedAt) {
    const { mode, reason = null, basicMs = null, chatbot = null } = answer;
    const serverMs = Math.round(performance.now() - startedAt);
    return { mode, reason, serverMs, basicMs, sources: answer.sources.length, chatbot };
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
  #payload({ conversationId, scholarshipId = null, message, history, profile }) {
    return { conversationId, scholarshipId, message, history, profile };
  }

  #errorData({ code, message }) {
    return { code, message };
  }
}

export default new ChatAiTurnService();
