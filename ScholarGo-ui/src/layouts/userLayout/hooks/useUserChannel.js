import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { nextTicketRefetchMs } from '~/layouts/userLayout/helpers';
import { channelService } from '~/services/channel.service';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { toPayload } from '~/utils/apiPayload';
import { isRealtimeEnabled } from '~/utils/realtime';

/**
 * Vé nghe kênh Realtime riêng của người dùng `{ topic, token, expires_at }`, tự xin vé mới trước khi hết hạn.
 * Chưa đăng nhập, realtime tắt hoặc BE chưa bật kênh (404) thì không có vé: nơi dùng chỉ còn tự làm mới theo chu kỳ.
 * Đăng xuất / phiên bị thu hồi thì cache bị xóa (`sessionEnded`, `useLogout`) nên kênh được gỡ theo.
 */
export function useUserChannel() {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const query = useQuery({
    queryKey: ['channel', 'user'],
    queryFn: () => channelService.getUser().then(toPayload),
    enabled: isAuthenticated && isRealtimeEnabled(),
    retry: false,
    staleTime: Infinity,
    // Chưa có vé (404 / lỗi) thì không hỏi dồn; đã có vé thì xin mới trước hạn
    refetchInterval: (current) => (current.state.data ? nextTicketRefetchMs(current.state.data.expires_at) : false),
    refetchIntervalInBackground: true, // tab ẩn vẫn phải giữ vé còn hạn
  });

  return query.data ?? null;
}
