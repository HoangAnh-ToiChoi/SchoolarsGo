import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { RECOMMEND_KEY } from '~/hooks/useRecommend';
import { profileService } from '~/services/profile.service';
import { toPayload } from '~/utils/apiPayload';

/** Lưu công tắc hồ sơ (quyền AI) qua PUT /profile, khóa đúng công tắc đang gửi. */
export function useNotificationPreferences() {
  const queryClient = useQueryClient();
  const [pendingKey, setPendingKey] = useState(null);

  const mutation = useMutation({
    mutationFn: ({ key, value }) => profileService.updateProfile({ [key]: value }),
    onMutate: ({ key }) => {
      setPendingKey(key);
    },
    onSuccess: (response, { value, item }) => {
      const updated = toPayload(response);
      if (updated) {
        // Giữ nguyên documents trong cache ['profile'] vì PUT /profile chỉ trả các cột bảng profiles
        queryClient.setQueryData(['profile'], (prev) => (prev ? { ...prev, ...updated } : updated));
      }
      // Đổi ai_consent làm đổi nguồn xếp hạng (ai/rules) của trang Gợi ý cho bạn và lưu ý ở Cài đặt thông báo
      queryClient.invalidateQueries({ queryKey: RECOMMEND_KEY });
      queryClient.invalidateQueries({ queryKey: ['notificationPreferences'] });
      toast.success(value ? item.onToast : item.offToast);
    },
    onError: (error) => {
      toast.error(error?.message || 'Không lưu được cài đặt thông báo, vui lòng thử lại');
    },
    onSettled: () => {
      setPendingKey(null);
    },
  });

  const togglePreference = (item, currentValue) => {
    if (mutation.isPending) return;
    mutation.mutate({ key: item.key, value: !currentValue, item });
  };

  return { pendingKey, isSaving: mutation.isPending, togglePreference };
}
