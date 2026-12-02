import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { authService } from '~/services/auth.service';

// Đổi mật khẩu: thành công thì báo và làm mới danh sách thiết bị (các máy khác vừa bị đá);
// lỗi (sai mật khẩu cũ, mất mạng) để form tự hiện cạnh ô nhập
export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ current, next }) => authService.changePassword({ current_password: current, new_password: next }),
    onSuccess: () => {
      toast.success('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.');
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
  });
}
