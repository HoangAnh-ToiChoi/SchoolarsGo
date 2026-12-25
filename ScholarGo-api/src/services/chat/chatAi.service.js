import {
  CHAT_AI_CONSENT_VERSION,
  CHAT_AI_CONVERSATION_LIMIT,
  CHAT_AI_DAILY_LIMIT,
  CHAT_AI_DAILY_WINDOW_MS,
  CHAT_AI_HISTORY_CHARS,
  CHAT_AI_HISTORY_MESSAGES,
  CHAT_AI_HISTORY_SOURCES,
  CHAT_AI_MESSAGE_LIMIT,
  CHAT_AI_SOURCE_TITLE_MAX,
  CHAT_AI_TITLE_MAX,
} from '~/constants/chat.js';
import { AppError, chatAi as chatAiErrors, scholarship as scholarshipErrors } from '~/constants/errors.js';
import chatAiModel from '~/models/chat/chatAi.model.js';
import chatbotClient from '~/services/chat/chatbotClient.service.js';
import truncateText from '~/utils/chat/truncateText.js';

const PROFILE_TEXT_FIELDS = [
  'gpa_scale', 'english_level', 'target_country', 'target_major', 'target_degree',
  'target_intake', 'current_degree', 'major', 'nationality',
];
const GPA_MAX = 4; // profiles.gpa đã quy về thang 4; laptop chỉ nhận 0–4
// Mỗi người một lượt đang chạy: nhiều kết nối song song của một tài khoản không chiếm hết hàng đợi laptop
const activeTurns = new Set();

// Hội thoại, đồng ý và chuẩn bị một lượt hỏi của /chatAi. Phần stream câu trả lời ở chatAiTurn.service.js
class ChatAiService {
  async getStatus(userId) {
    const [health, consent] = await Promise.all([chatbotClient.getStatus(), chatAiModel.findConsent(userId)]);
    return { ...health, consent: this.#toConsent(consent) };
  }

  async setConsent(userId, { chat, shareQuestions }) {
    // Rút lại đồng ý: xóa mốc + phiên bản, tắt luôn chia sẻ câu hỏi
    const saved = await chatAiModel.saveConsent(userId, {
      chat_consent_at: chat ? new Date().toISOString() : null,
      chat_consent_version: chat ? CHAT_AI_CONSENT_VERSION : null,
      chat_share_questions: chat && shareQuestions,
    });
    return this.#toConsent(saved);
  }

  async listConversations(userId) {
    return chatAiModel.findConversations(userId, CHAT_AI_CONVERSATION_LIMIT);
  }

  async getConversation(userId, conversationId) {
    const [conversation, messages] = await Promise.all([
      chatAiModel.findConversation(conversationId, userId),
      chatAiModel.findMessages(conversationId, userId, CHAT_AI_MESSAGE_LIMIT),
    ]);
    if (!conversation) throw new AppError(chatAiErrors.CONVERSATION_NOT_FOUND);

    return { ...conversation, messages: messages.reverse() };
  }

  async deleteConversation(userId, conversationId) {
    const deleted = await chatAiModel.deleteConversation(conversationId, userId);
    if (!deleted) throw new AppError(chatAiErrors.CONVERSATION_NOT_FOUND);
    return { deleted: true };
  }

  /**
   * Kiểm quyền với hội thoại, lưu câu hỏi, gom 6 lượt gần nhất và hồ sơ rút gọn (chỉ khi đã đồng ý dùng AI).
   * Ném lỗi trước khi mở SSE nên FE nhận response lỗi chuẩn (404 / 429).
   */
  async startTurn(userId, input) {
    if (activeTurns.has(userId)) throw new AppError(chatAiErrors.TURN_IN_PROGRESS);
    activeTurns.add(userId);
    try {
      return await this.#prepareTurn(userId, input);
    } catch (err) {
      activeTurns.delete(userId);
      throw err;
    }
  }

  // Gọi khi lượt trả lời xong (chatAiTurn.service.run), kể cả khi lỗi
  endTurn(userId) {
    activeTurns.delete(userId);
  }

  async #prepareTurn(userId, { conversationId, scholarshipId, message, clientMessageId }) {
    // Chưa đồng ý (hoặc đồng ý phiên bản cũ) vẫn hỏi được ở chế độ cơ bản: không gửi gì cho laptop
    const consented = this.#toConsent(await chatAiModel.findConsent(userId)).chat;

    // "Thử lại": câu hỏi đã lưu ở lần trước thì dùng lại, kể cả hội thoại mới mà FE chưa kịp nhận conversationId
    const retried = clientMessageId
      ? await chatAiModel.findUserMessageByClientId(userId, clientMessageId, conversationId)
      : null;
    const ownId = retried?.conversation_id ?? conversationId;
    const conversation = ownId
      ? await this.#ownConversation(userId, ownId)
      : await this.#newConversation(userId, scholarshipId, message);
    const since = new Date(Date.now() - CHAT_AI_DAILY_WINDOW_MS).toISOString();
    const [recent, profile, aiAnswers] = await Promise.all([
      chatAiModel.findRecentMessages(conversation.id, userId, CHAT_AI_HISTORY_MESSAGES + (retried ? 2 : 0)),
      consented ? chatAiModel.findChatProfile(userId) : null,
      consented ? chatAiModel.countAiAnswers(userId, since) : 0,
    ]);
    if (!retried) {
      await chatAiModel.insertMessage({
        conversation_id: conversation.id,
        user_id: userId,
        role: 'user',
        content: message,
        ...(clientMessageId && { client_message_id: clientMessageId }),
      });
    }

    return {
      userId,
      consented,
      overDailyLimit: aiAnswers >= CHAT_AI_DAILY_LIMIT,
      conversationId: conversation.id,
      scholarshipId: conversation.scholarship_id,
      message,
      history: this.#historyBefore(recent, retried?.id).reverse().map(row => this.#toTurn(row)),
      profile: consented ? this.#toChatProfile(profile) : null,
    };
  }

  // `recent` mới trước. Thử lại: bỏ câu hỏi đã lưu và mọi tin sau nó (câu trả lời dở) để lịch sử không chứa bản trùng
  #historyBefore(recent, retriedId) {
    if (!retriedId) return recent;
    const index = recent.findIndex(row => row.id === retriedId);
    return recent.slice(index + 1, index + 1 + CHAT_AI_HISTORY_MESSAGES);
  }

  async #ownConversation(userId, conversationId) {
    const conversation = await chatAiModel.findConversation(conversationId, userId);
    if (!conversation) throw new AppError(chatAiErrors.CONVERSATION_NOT_FOUND);
    return conversation;
  }

  async #newConversation(userId, scholarshipId, message) {
    if (scholarshipId) {
      const exists = await chatAiModel.scholarshipExists(scholarshipId);
      if (!exists) throw new AppError(scholarshipErrors.NOT_EXISTS);
    }

    const title = truncateText(message, CHAT_AI_TITLE_MAX);
    return chatAiModel.createConversation({ userId, title, scholarshipId });
  }

  // Lượt trợ lý kèm nguồn (title + scholarshipId) để câu nối tiếp ("cái đó cần IELTS bao nhiêu") lọc đúng học bổng
  #toTurn({ role, content, sources }) {
    const turn = { role, content: truncateText(content, CHAT_AI_HISTORY_CHARS) };
    if (role !== 'assistant' || !Array.isArray(sources) || sources.length === 0) return turn;

    const refs = sources.slice(0, CHAT_AI_HISTORY_SOURCES).map(source => ({
      title: truncateText(String(source.title ?? ''), CHAT_AI_SOURCE_TITLE_MAX),
      scholarshipId: source.scholarshipId ?? null,
    }));
    return { ...turn, sources: refs };
  }

  // Đúng 11 trường của contracts/chat/chatRequest.json
  #toChatProfile(profile) {
    const row = profile ?? {};
    const gpa = this.#toNumber(row.gpa);
    const validGpa = gpa !== null && gpa >= 0 && gpa <= GPA_MAX;
    const certificates = Array.isArray(row.certificates) ? row.certificates : [];
    const texts = PROFILE_TEXT_FIELDS.map(field => [field, this.#toText(row[field])]);

    return {
      gpa: validGpa ? gpa : null,
      certificates: certificates.map(item => this.#toCertificate(item)),
      ...Object.fromEntries(texts),
    };
  }

  // Hồ sơ lưu { type, score?, level? }; hợp đồng chỉ nhận { type, score }
  #toCertificate(item) {
    return { type: String(item?.type ?? ''), score: this.#toNumber(item?.score) };
  }

  // Number(null) là 0: thiếu giá trị phải thành null, không thành điểm 0
  #toNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  #toText(value) {
    return value === null || value === undefined ? null : String(value);
  }

  #toConsent(row) {
    return {
      // Đổi nội dung đồng ý (tăng CHAT_AI_CONSENT_VERSION) thì phải đồng ý lại
      chat: Boolean(row?.chat_consent_at) && row?.chat_consent_version === CHAT_AI_CONSENT_VERSION,
      shareQuestions: row?.chat_share_questions === true,
      version: row?.chat_consent_version ?? null,
      consentedAt: row?.chat_consent_at ?? null,
    };
  }
}

export default new ChatAiService();
