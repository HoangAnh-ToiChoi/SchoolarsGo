import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

/** Mọi thao tác quản trị cùng một nhịp: gọi API → làm mới dữ liệu liên quan → báo kết quả. */
export function useAdminMutation(mutationFn, { invalidate, success }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      // Thao tác nào cũng sinh một dòng nhật ký và có thể đổi số ở Tổng quan
      [...invalidate, 'stats', 'auditLogs'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      toast.success(success);
    },
    onError: (error) => toast.error(error.message),
  });
}
