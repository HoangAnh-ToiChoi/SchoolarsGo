import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { CHAT_QUERY_KEYS, STATUS_STALE_MS } from '~/pages/chat/constants';
import { chatAiService } from '~/services/chatAi.service';
import { toPayload } from '~/utils/apiPayload';

/** Trạng thái trợ lý (laptop bật/tắt, hàng đợi) + đồng ý của người dùng. Không poll: backend giới hạn số lần hỏi laptop. */
export function useChatAiStatus() {
  return useQuery({
    queryKey: CHAT_QUERY_KEYS.status,
    queryFn: () => chatAiService.getStatus().then(toPayload),
    staleTime: STATUS_STALE_MS,
  });
}

/** Đồng ý (chat: true) hoặc rút lại đồng ý (chat: false). Ghi kết quả thẳng vào cache trạng thái. */
export function useSaveConsent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (consent) => chatAiService.saveConsent(consent).then(toPayload),
    onSuccess: (consent) => {
      queryClient.setQueryData(CHAT_QUERY_KEYS.status, (old) => (old ? { ...old, consent } : old));
    },
  });
}
