import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { RESULT_TOAST } from '~/pages/notifications/constants';
import { describeJobResult } from '~/pages/notifications/helpers/jobResult';
import adminService from '~/services/admin.service';
import { toPayload } from '~/utils/apiPayload';

// Không dùng useAdminMutation: câu báo và màu (thành công / không làm được gì) tùy kết quả từng mô phỏng
export function useRunJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (job) => adminService.runJob(job).then(toPayload),
    onSuccess: (result, job) => {
      ['notifications', 'notifications/outbox', 'notificationStats', 'stats', 'auditLogs'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      const { ok, text } = describeJobResult(job, result);
      if (ok) toast.success(text, RESULT_TOAST);
      else toast(text, RESULT_TOAST);
    },
    onError: (error) => toast.error(error.message),
  });
}
