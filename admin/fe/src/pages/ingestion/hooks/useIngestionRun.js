import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { INGESTION_JOB, INGESTION_STATUS_KEY, STATUS_POLL_MS } from '~/pages/ingestion/constants';
import { describeRun } from '~/pages/ingestion/helpers';
import adminService from '~/services/admin.service';
import { toPayload } from '~/utils/apiPayload';

/** Bấm kéo rồi theo dõi tới khi xong. Rời trang quay lại, hoặc cron đang kéo, vẫn thấy đúng trạng thái đang chạy. */
export function useIngestionRun() {
  const queryClient = useQueryClient();
  const wasRunning = useRef(false);

  // Lỗi hỏi trạng thái không báo ra: trang vẫn xem lịch sử được, bấm nút sẽ thấy lỗi cụ thể
  const { data: status } = useQuery({
    queryKey: INGESTION_STATUS_KEY,
    queryFn: () => adminService.getIngestionStatus().then(toPayload),
    refetchInterval: ({ state }) => (state.data?.isRunning ? STATUS_POLL_MS : false),
    staleTime: 0,
    retry: false,
  });
  const isRunning = status?.isRunning ?? false;

  useEffect(() => {
    const hasFinished = wasRunning.current && !isRunning;
    wasRunning.current = isRunning;
    if (!hasFinished) return;

    ['ingestionRuns', 'scholarships', 'notifications', 'stats'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
    const { ok, text } = describeRun(status?.lastRun);
    if (ok) toast.success(text);
    else toast.error(text);
  }, [isRunning, status, queryClient]);

  const { mutate, isPending } = useMutation({
    mutationFn: () => adminService.runJob(INGESTION_JOB).then(toPayload),
    onSuccess: (result) => {
      // Đặt sẵn "đang chạy": lượt kéo xong nhanh trước lần hỏi đầu tiên vẫn báo được kết quả
      queryClient.setQueryData(INGESTION_STATUS_KEY, { isRunning: true, lastRun: null });
      queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
      toast(result?.started ? 'Đang kéo học bổng, mất vài phút' : 'Đang có một lượt kéo chạy rồi, chờ xong nhé');
    },
    onError: (error) => toast.error(error.message),
  });

  return { run: mutate, isBusy: isPending || isRunning };
}
