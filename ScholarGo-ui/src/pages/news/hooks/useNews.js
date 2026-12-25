import { useQuery } from '@tanstack/react-query';

import { fetchNews } from '~/services/news.service';
import { toPayload } from '~/utils/apiPayload';

export const useNews = (params = {}) =>
  useQuery({
    queryKey: ['news', params],
    queryFn: () => fetchNews(params).then(toPayload),
    staleTime: 30 * 60 * 1000,
  });
