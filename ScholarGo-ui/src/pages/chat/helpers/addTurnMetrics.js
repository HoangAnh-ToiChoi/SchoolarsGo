import { NO_TURN_METRICS } from '~/pages/chat/constants';

/**
 * Thêm số đo của lượt vừa xong vào kho số đo của phiên (cache CHAT_QUERY_KEYS.turnMetrics), khóa là id tin trả lời
 * server đã lưu (`done.messageId`): hội thoại có tải lại từ server thì tin đó vẫn tìm được số đo của mình.
 * Giá trị = số đo server gửi + `intent` của lượt + `clientMs` trình duyệt đo. Không sửa kho cũ.
 * Lượt không có số đo (server bản cũ, bản demo) hoặc chưa lưu được câu trả lời → trả nguyên kho.
 */
export function addTurnMetrics(store = NO_TURN_METRICS, draft) {
  const messageId = draft?.done?.messageId;
  if (!messageId || !draft.metrics) return store;

  const entry = { ...draft.metrics, intent: draft.done.intent ?? null, clientMs: draft.clientMs ?? null };
  return { ...store, [messageId]: entry };
}
