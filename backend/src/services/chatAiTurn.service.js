import { CHAT_AI_EVENTS, CHAT_AI_MODES } from '~/constants/chat.js';
import { chatAi as chatAiErrors } from '~/constants/errors.js';
import chatAiModel from '~/models/chatAi.model.js';
import chatService from '~/services/chat.service.js';
import chatbotClient from '~/services/chatbotClient.service.js';

const FORWARDED_EVENTS = new Set(CHAT_AI_EVENTS);

/**
 * Trả lời một lượt đã chuẩn bị (chatAi.service.startTurn) qua SSE. `stream` = { send(event, data), signal }.
 * Laptop trả lời được → chuyển nguyên sự kiện, Express phát `mode` khi có sự kiện đầu tiên.
 * Laptop tắt / lỗi kết nối / hàng đợi đầy / 30 s chưa có sự kiện → chế độ cơ bản (chat.service regex).
 * Luôn kết thúc bằng `done { conversationId, intent, messageId }` sau khi đã lưu câu trả lời.
 */
class ChatAiTurnService {
  async run(turn, stream, options = {}) {
    // try/catch có chủ ý: SSE đã mở nên lỗi (vd. lưu DB) không thành response lỗi được, phải thành sự kiện `error`
    try {
      const reply = await this.#askChatbot(turn, stream, options);
      const answer = reply ?? (await this.#answerBasic(turn, stream));
      await this.#finish(turn, answer, stream);
    } catch (err) {
      console.error('[ChatAi] lượt chat lỗi:', err.message);
      stream.send('error', this.#errorData(chatAiErrors.STREAM_FAILED));
    }
  }

  // null = chưa có sự kiện nào từ laptop: nơi gọi dùng chế độ cơ bản
  async #askChatbot(turn, stream, { firstEventMs }) {
    const answer = { mode: CHAT_AI_MODES.ai, content: '', sources: [], intent: null, incomplete: false, done: false };
    const onEvent = (event, data) => this.#onEvent(event, data, answer, stream);
    const result = await chatbotClient.streamChat({
      userId: turn.userId,
      payload: this.#payload(turn),
      signal: stream.signal,
      onEvent,
      firstEventMs,
    });
    if (!result.started) return null;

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
    if (event === 'sources' && Array.isArray(data)) answer.sources = data;
    if (event === 'error') answer.incomplete = true;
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

  async #answerBasic(turn, stream) {
    const messages = [...turn.history, { role: 'user', content: turn.message }];
    const content = await chatService.chat(messages, { userId: turn.userId });

    stream.send('mode', CHAT_AI_MODES.basic);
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
