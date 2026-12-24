import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { useRealtimeSignal } from '~/hooks/useRealtimeSignal';
import { notificationService } from '~/services/notification.service';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { toPage } from '~/utils/apiPayload';
import { REALTIME_NOTIFICATION_EVENT } from '~/utils/constants';
import { useUserChannel } from './useUserChannel';

const KEY = ['notifications'];
// Chỉ dùng khi không có kênh realtime (realtime tắt, bản demo, BE chưa bật kênh): không thì chuông đứng yên
const REFRESH_MS = 5 * 60 * 1000;

// Thông báo của người dùng: server tạo nhắc hạn (14/7/1 ngày) và lưu trạng thái đã đọc,
// nên đổi máy/trình duyệt vẫn đúng.
export function useNotifications() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const queryClient = useQueryClient();
  const ticket = useUserChannel();

  // Có kênh realtime thì không hỏi định kỳ. Mở lại tab vẫn tải lại một lần: máy ngủ lâu có thể lỡ tín hiệu
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => notificationService.getAll().then(toPage),
    enabled: isAuthenticated,
    refetchInterval: ticket ? false : REFRESH_MS,
    refetchOnWindowFocus: true,
  });

  // Có thông báo mới thì DB phát tín hiệu lên kênh riêng của người dùng → tải lại danh sách ngay.
  // Kênh vào lại sau khi rớt mạng cũng tải lại, vì tín hiệu phát lúc rớt đã mất
  const reload = () => queryClient.invalidateQueries({ queryKey: KEY, exact: true });
  useRealtimeSignal(ticket, REALTIME_NOTIFICATION_EVENT, reload, reload);

  // Đánh dấu ngay trên giao diện, lỗi thì trả lại như cũ
  const optimistic = (isTarget) => ({
    onMutate: async function onMutate(id) {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData(KEY);

      queryClient.setQueryData(KEY, (old) => {
        if (!old) return old;

        const now = new Date().toISOString();
        const items = old.items.map((n) => (isTarget(n, id) && !n.read_at ? { ...n, read_at: now } : n));

        return { items, meta: { ...old.meta, unread: items.filter((n) => !n.read_at).length } };
      });

      return { previous };
    },
    onError: (_err, _id, context) => queryClient.setQueryData(KEY, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });

  // Bấm vào thông báo: server đánh dấu đã đọc + ghi lượt mở (admin xem tỉ lệ mở từng mức)
  const open = useMutation({
    mutationFn: (id) => notificationService.open(id),
    ...optimistic((n, id) => n.id === id),
  });
  // "Không quan tâm": gỡ khỏi chuông ngay, lỗi thì trả lại
  const dismiss = useMutation({
    mutationFn: (id) => notificationService.dismiss(id),
    onMutate: async function onMutate(id) {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData(KEY);
      queryClient.setQueryData(KEY, (old) => {
        if (!old) return old;
        const items = old.items.filter((n) => n.id !== id);
        return { items, meta: { ...old.meta, unread: items.filter((n) => !n.read_at).length } };
      });
      return { previous };
    },
    onError: (_err, _id, context) => queryClient.setQueryData(KEY, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const markAllRead = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    ...optimistic(() => true),
  });

  const items = query.data?.items ?? [];

  return {
    items,
    unreadCount: query.data?.meta?.unread ?? items.filter((n) => !n.read_at).length,
    isLoading: query.isLoading,
    isError: query.isError,
    fetchStatus: query.fetchStatus,
    refetch: query.refetch,
    // Mở lần nào cũng ghi (đọc rồi vẫn tính lượt mở), server chỉ giữ lần mở đầu tiên
    open: (id) => open.mutate(id),
    dismiss: (id) => dismiss.mutate(id),
    markAllRead: () => markAllRead.mutate(),
  };
}
