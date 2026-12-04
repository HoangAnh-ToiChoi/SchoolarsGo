import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { recommendService } from '~/services/recommend.service';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { toPage } from '~/utils/apiPayload';

// Tiền tố khóa cache gợi ý: hồ sơ, tài liệu, học bổng đổi thì làm mới theo tiền tố này
export const RECOMMEND_KEY = ['recommend'];

export const useRecommend = (topN = 10, enabled = true) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return useQuery({
    queryKey: [...RECOMMEND_KEY, topN],
    queryFn: () => recommendService.recommend(topN).then(toPage),
    enabled: Boolean(enabled) && isAuthenticated,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
};
