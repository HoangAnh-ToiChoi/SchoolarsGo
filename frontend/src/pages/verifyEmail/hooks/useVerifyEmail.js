import { useQuery } from '@tanstack/react-query';

import { authService } from '~/services/auth.service';

/**
 * Gửi token trong link lên server một lần khi mở trang. useQuery (không phải mutation) để StrictMode / mở lại tab
 * không gửi trùng: cùng token thì dùng chung kết quả. Không tự thử lại: token sai thì thử bao nhiêu cũng sai.
 */
export function useVerifyEmail(token) {
  return useQuery({
    queryKey: ['verifyEmail', token],
    queryFn: () => authService.verifyEmail(token),
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
