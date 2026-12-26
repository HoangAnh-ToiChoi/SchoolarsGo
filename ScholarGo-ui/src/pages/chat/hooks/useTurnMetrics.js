import { useQuery, useQueryClient } from '@tanstack/react-query';

import { CHAT_QUERY_KEYS, NO_TURN_METRICS } from '~/pages/chat/constants';

/**
 * Số đo của các lượt đã hỏi trong phiên này: `{ [id tin trả lời]: mục số đo }`, do useChatTurn ghi khi lượt xong.
 * Server không lưu số đo nên query này không gọi mạng, chỉ đọc cache: tải lại trang hoặc đổi tài khoản là hết.
 */
export function useTurnMetrics() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: CHAT_QUERY_KEYS.turnMetrics,
    // Không có API nào trả số đo: nếu có nơi đòi tải lại thì trả đúng thứ đang giữ, không làm mất
    queryFn: () => queryClient.getQueryData(CHAT_QUERY_KEYS.turnMetrics) ?? NO_TURN_METRICS,
    enabled: false,
    initialData: NO_TURN_METRICS,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  return data;
}
