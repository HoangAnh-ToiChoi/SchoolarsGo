import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import authService from '~/services/auth.service';
import { toPayload } from '~/utils/apiPayload';
import { ME_KEY, endSession } from '~/utils/queryClient';

// Chưa đăng nhập là trạng thái bình thường, không phải lỗi: trả null. Lỗi mạng / 500 vẫn là lỗi để hiện nút thử lại
function fetchMe() {
  return authService.getMe().then(toPayload).catch((error) => {
    if (error.status === 401 || error.status === 403) return null;
    throw error;
  });
}

export const useMe = () => useQuery({ queryKey: ME_KEY, queryFn: fetchMe, staleTime: Infinity });

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials) => authService.login(credentials).then(toPayload),
    onSuccess: ({ user }) => queryClient.setQueryData(ME_KEY, user),
  });
}

export function useGoogleLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credential) => authService.googleLogin(credential).then(toPayload),
    onSuccess: ({ user }) => queryClient.setQueryData(ME_KEY, user),
  });
}

export const useLogout = () => useMutation({ mutationFn: () => authService.logout(), onSuccess: endSession });
