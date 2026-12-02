import { useQuery } from '@tanstack/react-query';

import { scholarshipService } from '~/services/scholarship.service';
import { toPayload } from '~/utils/apiPayload';

// Danh sách chỉ có vài cột: form sửa cần bản đầy đủ. Không giữ cache để mở lại là thấy dữ liệu mới nhất
export function useScholarshipDetail(idOrSlug) {
  return useQuery({
    queryKey: ['scholarship', idOrSlug, 'adminEdit'],
    queryFn: () => scholarshipService.getById(idOrSlug).then(toPayload),
    staleTime: 0,
    gcTime: 0,
    // 404 là học bổng đã quá hạn hoặc bị xóa: thử lại cũng vô ích
    retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
  });
}
