import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { describeJobResult } from '~/pages/notifications/helpers/jobResult';
import adminService from '~/services/admin.service';
import { toPayload } from '~/utils/apiPayload';

// Không dùng useAdminMutation: câu báo và màu (thành công / không làm được gì) tùy kết quả từng job
export function useRunJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (job) => adminService.runJob(job).then(toPayload),
    onSuccess: (result, job) => {
      ['notifications', 'stats', 'auditLogs'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      const { ok, text } = describeJobResult(job, result);
      if (ok) toast.success(text);
      else toast(text);
    },
    onError: (error) => toast.error(error.message),
  });
}
