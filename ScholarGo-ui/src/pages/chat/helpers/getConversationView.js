import { isQueryOffline } from '~/utils/queryStatus';

/**
 * Khung tin nhắn hiện gì:
 * 'loading' đang tải hội thoại · 'offline' mất mạng, chưa có gì để hiện · 'missing' không tìm thấy (đã xóa / không phải của mình) ·
 * 'error' lỗi khác · 'empty' hội thoại mới chưa có tin · 'messages' có tin hoặc đang có lượt chạy.
 * Tải lại ở nền hỏng (không phải 404) mà cache đã có tin thì vẫn 'messages': màn lỗi thay cả khung sẽ che mất tin người dùng đang đọc.
 */
export function getConversationView({ conversationId, query, hasTurn }) {
  if (hasTurn) return 'messages';
  if (conversationId && query.isLoading) return 'loading';
  if (conversationId && isQueryOffline(query, Boolean(query.data))) return 'offline';
  const hasMessages = Boolean(query.data?.messages?.length);
  if (conversationId && query.isError && query.error?.status === 404) return 'missing';
  if (conversationId && query.isError && !hasMessages) return 'error';
  return hasMessages ? 'messages' : 'empty';
}
