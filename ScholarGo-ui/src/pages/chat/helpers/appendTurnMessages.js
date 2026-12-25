import { CHAT_TITLE_MAX } from '~/pages/chat/constants';

import { getLocalQuestionId, hasQuestion } from './hasQuestion';

// Không cắt đôi emoji (hai mã UTF-16) ở cuối tiêu đề, giống backend truncateText
const LONE_HIGH_SURROGATE = /[\uD800-\uDBFF]$/;

/**
 * Ghi lượt vừa xong (câu hỏi + câu trả lời đã lưu ở server) vào cache hội thoại, không phải tải lại.
 * `previous` là dữ liệu cũ của query hội thoại. Chưa có (hội thoại vừa tạo, hoặc hội thoại cũ chưa tải xong lịch sử) thì dựng vỏ:
 * tên và học bổng lấy từ dòng cùng id trong danh sách `conversations`. Không có dòng đó: hội thoại do chính lượt này tạo (`isNew`)
 * thì tên tạm là câu hỏi, giống tên server đặt; hội thoại có sẵn thì để tên trống (null), không lấy câu vừa hỏi làm tên của nó.
 * Bấm "Thử lại" (cùng `clientMessageId`): server không lưu lại câu hỏi nên cache cũng không thêm bản trùng.
 * Câu trả lời đã nằm trong `previous` (bản tải lại từ server đã gồm lượt này) thì trả `undefined`: `setQueryData` nhận
 * `undefined` sẽ giữ nguyên cache, kể cả cờ lỗi và cờ cần tải lại của query.
 */
export function appendTurnMessages(previous, { conversationId, isNew, scholarshipId, question, clientMessageId, draft, now, conversations }) {
  const createdAt = now.toISOString();
  const userId = clientMessageId ? getLocalQuestionId(clientMessageId) : `local-${draft.done?.messageId ?? now.getTime()}`;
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
  const messages = previous?.messages ?? [];
  if (messages.some((message) => message.id === assistantMessage.id)) return undefined;

  const listed = conversations?.find((item) => item.id === conversationId);
  const base = previous ?? listed ?? {
    id: conversationId,
    title: isNew ? question.slice(0, CHAT_TITLE_MAX).replace(LONE_HIGH_SURROGATE, '') : null,
    scholarship_id: scholarshipId ?? null,
    created_at: createdAt,
    updated_at: createdAt,
  };
  const asked = hasQuestion(messages, clientMessageId);
  return { ...base, messages: [...messages, ...(asked ? [] : [userMessage]), assistantMessage] };
}
