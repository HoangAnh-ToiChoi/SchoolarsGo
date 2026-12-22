import { CHAT_TITLE_MAX } from '~/pages/chat/constants';

/**
 * Ghi lượt vừa xong (câu hỏi + câu trả lời đã lưu ở server) vào cache hội thoại, không phải tải lại.
 * `previous` là dữ liệu cũ của query hội thoại (undefined khi vừa tạo hội thoại mới).
 * Bấm "Thử lại" (cùng `clientMessageId`): server không lưu lại câu hỏi nên cache cũng không thêm bản trùng.
 */
export function appendTurnMessages(previous, { conversationId, scholarshipId, question, clientMessageId, draft, now }) {
  const createdAt = now.toISOString();
  const userId = clientMessageId ? `local-q-${clientMessageId}` : `local-${draft.done?.messageId ?? now.getTime()}`;
  const userMessage = {
    id: userId,
    role: 'user',
    content: question,
    sources: [],
    mode: null,
    incomplete: false,
    created_at: createdAt,
  };
  const assistantMessage = {
    id: draft.done?.messageId ?? `local-reply-${now.getTime()}`,
    role: 'assistant',
    content: draft.content,
    sources: draft.sources,
    mode: draft.mode,
    basicReason: draft.basicReason ?? null,
    incomplete: Boolean(draft.error),
    created_at: createdAt,
  };
  const base = previous ?? {
    id: conversationId,
    title: question.slice(0, CHAT_TITLE_MAX),
    scholarship_id: scholarshipId ?? null,
    created_at: createdAt,
    updated_at: createdAt,
  };

  const messages = previous?.messages ?? [];
  const asked = messages.some((message) => message.id === userId);
  return { ...base, messages: [...messages, ...(asked ? [] : [userMessage]), assistantMessage] };
}
