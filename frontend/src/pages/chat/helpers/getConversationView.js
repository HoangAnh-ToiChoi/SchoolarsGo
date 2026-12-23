/**
 * Khung tin nhắn hiện gì:
 * 'loading' đang tải hội thoại · 'missing' không tìm thấy (đã xóa / không phải của mình) · 'error' lỗi khác ·
 * 'empty' hội thoại mới chưa có tin · 'messages' có tin hoặc đang có lượt chạy.
 */
export function getConversationView({ conversationId, query, hasTurn }) {
  if (hasTurn) return 'messages';
  if (conversationId && query.isLoading) return 'loading';
  if (conversationId && query.isError) return query.error?.status === 404 ? 'missing' : 'error';
  return query.data?.messages?.length ? 'messages' : 'empty';
}
