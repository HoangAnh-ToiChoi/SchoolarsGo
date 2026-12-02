import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { authService } from '~/services/auth.service';

// Đổi mật khẩu: thành công thì báo; lỗi (sai mật khẩu cũ, mất mạng) để form tự hiện cạnh ô nhập
export function useChangePassword() {
  return useMutation({
    mutationFn: ({ current, next }) => authService.changePassword({ current_password: current, new_password: next }),
    onSuccess: () => toast.success('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.'),
  });
}
