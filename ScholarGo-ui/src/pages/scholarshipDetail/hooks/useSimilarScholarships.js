import { useQuery } from '@tanstack/react-query';

import { SIMILAR_LIMIT } from '~/pages/scholarshipDetail/constants';
import { scholarshipService } from '~/services/scholarship.service';
import { toPage } from '~/utils/apiPayload';

/**
 * Học bổng tương tự của một học bổng (khối phụ cuối trang chi tiết). Lỗi thì không thử lại để khỏi tốn lượt
 * của route công khai có giới hạn 30 lần / phút; chính học bổng đang xem bị loại phòng thủ ở FE.
 */
export function useSimilarScholarships(scholarshipId) {
  const query = useQuery({
    queryKey: ['scholarships', 'similar', scholarshipId],
    queryFn: () => scholarshipService.getSimilar(scholarshipId).then(toPage),
    enabled: Boolean(scholarshipId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const items = (query.data?.items ?? []).filter((item) => item.id !== scholarshipId).slice(0, SIMILAR_LIMIT);

  return { items, isLoading: query.isLoading, isError: query.isError };
}
