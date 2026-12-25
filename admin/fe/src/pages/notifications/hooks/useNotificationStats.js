import { useQuery } from '@tanstack/react-query';

import adminService from '~/services/admin.service';
import { toPayload } from '~/utils/apiPayload';

/** Hiệu quả từng loại thông báo 30 ngày (tạo / mở / "Không quan tâm") + số mail theo trạng thái. */
export function useNotificationStats() {
  return useQuery({ queryKey: ['notificationStats'], queryFn: () => adminService.getNotificationStats().then(toPayload) });
}
