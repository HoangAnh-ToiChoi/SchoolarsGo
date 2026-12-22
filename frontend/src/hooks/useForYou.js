import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { forYouService } from '~/services/forYou.service';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { toPage } from '~/utils/apiPayload';

// Nằm dưới tiền tố 'scholarships': lưu / bỏ lưu học bổng làm mới danh sách thì phần ưu tiên cũng tính lại
export const FOR_YOU_KEY = ['scholarships', 'forYou'];

// Lỗi thì trang Khám phá chỉ hiện danh sách thường, không báo lỗi riêng
export const useForYou = (params, enabled = true) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return useQuery({
    queryKey: [...FOR_YOU_KEY, params],
    queryFn: () => forYouService.getForYou(params).then(toPage),
    enabled: Boolean(enabled) && isAuthenticated,
    staleTime: 60 * 1000,
    retry: false,
  });
};
