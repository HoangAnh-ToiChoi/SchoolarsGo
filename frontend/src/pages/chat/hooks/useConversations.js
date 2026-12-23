import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { CHAT_QUERY_KEYS } from '~/pages/chat/constants';
import { chatAiService } from '~/services/chatAi.service';
import { toPayload } from '~/utils/apiPayload';

export function useConversations({ enabled }) {
  return useQuery({
    queryKey: CHAT_QUERY_KEYS.conversations,
    queryFn: () => chatAiService.getConversations().then((res) => toPayload(res) ?? []),
    enabled,
  });
}

/** Một hội thoại kèm tin nhắn (cũ trước). Không tìm thấy (404) thì thử lại cũng vô ích. */
export function useConversation(conversationId, { enabled = Boolean(conversationId) } = {}) {
  return useQuery({
    queryKey: CHAT_QUERY_KEYS.conversation(conversationId),
    queryFn: () => chatAiService.getConversation(conversationId).then(toPayload),
    enabled,
    retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
  });
}

/**
 * Xóa cứng một hội thoại; `onDeleted(id)` để trang rời hội thoại đang mở và tắt query của nó (canLoadConversation).
 * Gọi `onDeleted` trước khi bỏ cache: cùng một lượt vẽ, query đã tắt nên không gọi lại server ra 404.
 */
export function useDeleteConversation({ onDeleted }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => chatAiService.deleteConversation(id),
    onSuccess: (_, id) => {
      onDeleted?.(id);
      queryClient.cancelQueries({ queryKey: CHAT_QUERY_KEYS.conversation(id) });
      queryClient.removeQueries({ queryKey: CHAT_QUERY_KEYS.conversation(id) });
      queryClient.setQueryData(CHAT_QUERY_KEYS.conversations, (old) => old?.filter((item) => item.id !== id));
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversations });
    },
  });
}
