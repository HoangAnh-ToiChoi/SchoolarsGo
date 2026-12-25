import { useQuery } from '@tanstack/react-query';

import adminService from '~/services/admin.service';
import { toPayload } from '~/utils/apiPayload';

// Danh sách chỉ có vài cột: form sửa cần bản đầy đủ. Không giữ cache để mở lại là thấy dữ liệu mới nhất
export function useScholarshipDetail(id) {
  return useQuery({
    queryKey: ['scholarship', id],
    queryFn: () => adminService.getScholarship(id).then(toPayload),
    staleTime: 0,
    gcTime: 0,
  });
}
