import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { interactionService } from '~/services/interaction.service';
import { selectIsAuthenticated } from '~/store/slices/authSlice';

// Ghi một lượt xem khi người dùng đã đăng nhập mở học bổng (BE gộp trùng trong ngày).
// Ghi lỗi không ảnh hưởng trang chi tiết nên không báo gì
export function useRecordView(scholarshipId) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { mutate } = useMutation({ mutationFn: interactionService.recordView, retry: false });

  useEffect(() => {
    if (isAuthenticated && scholarshipId) mutate(scholarshipId);
  }, [isAuthenticated, scholarshipId, mutate]);
}
