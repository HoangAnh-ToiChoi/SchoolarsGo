/**
 * Có tải hội thoại `conversationId` không. Hội thoại vừa xóa (`deletedId`) thì không: URL đổi trong startTransition
 * nên còn một lượt vẽ giữ id cũ, query (cache đã xóa) sẽ gọi lại server và nhận 404.
 */
export function canLoadConversation(conversationId, deletedId) {
  return Boolean(conversationId) && conversationId !== deletedId;
}
