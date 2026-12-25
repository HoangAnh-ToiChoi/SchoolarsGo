import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { notificationService } from '~/services/notification.service';
import { toPayload } from '~/utils/apiPayload';

const KEY = ['notificationPreferences'];

/** Kênh nhận của 4 loại thông báo: đọc một lần, đổi từng loại (server trả cả bộ sau khi lưu). */
export function useNotificationChannels() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => notificationService.getPreferences().then(toPayload) });

  const mutation = useMutation({
    mutationFn: ({ key, value }) => notificationService.updatePreferences({ [key]: value }).then(toPayload),
    onSuccess: (saved) => {
      queryClient.setQueryData(KEY, saved);
      // Đổi kênh nhắc hạn (tắt / bật) làm đổi nội dung chuông
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Đã lưu cài đặt thông báo');
    },
    onError: (error) => toast.error(error?.message || 'Không lưu được cài đặt thông báo, vui lòng thử lại'),
  });

  return {
    channels: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    savingKey: mutation.isPending ? mutation.variables?.key : null,
    setChannel: (key, value) => mutation.mutate({ key, value }),
  };
}
