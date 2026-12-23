import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

/**
 * Mutation theo nhịp chung: gọi API → làm mới các danh sách liên quan → báo kết quả bằng toast.
 * invalidate: danh sách query key cần làm mới khi thành công.
 */
export function useNotifyMutation(mutationFn, { invalidate, success, failure }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      invalidate.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
      toast.success(success);
    },
    onError: (error) => toast.error(error.message || failure),
  });
}
