/** Mã tạm của câu hỏi trong cache, trước khi tải lại hội thoại từ server. */
export function getLocalQuestionId(clientMessageId) {
  return `local-q-${clientMessageId}`;
}

/**
 * Câu hỏi có khóa `clientMessageId` đã nằm trong danh sách tin chưa: bản ghi tạm trong cache, hoặc bản server đã lưu.
 * Bấm "Thử lại" dùng lại khóa cũ nên đã có thì không hiện (và không thêm) câu hỏi lần hai.
 */
export function hasQuestion(messages, clientMessageId) {
  if (!clientMessageId) return false;
  const localId = getLocalQuestionId(clientMessageId);
  return messages.some((message) => message.id === localId || message.client_message_id === clientMessageId);
}
