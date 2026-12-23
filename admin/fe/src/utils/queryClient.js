import { QueryClient } from '@tanstack/react-query';

export const ME_KEY = ['me'];

// Lỗi 4xx (hết phiên, thiếu quyền, dữ liệu sai) thử lại cũng vô ích
function shouldRetry(failureCount, error) {
  const isClientError = error?.status >= 400 && error?.status < 500;
  return !isClientError && failureCount < 2;
}

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60 * 1000, retry: shouldRetry, refetchOnWindowFocus: false } },
});

/** Hết phiên: xóa mọi dữ liệu quản trị khỏi bộ nhớ, me = null để RequireAdmin đưa về trang đăng nhập. */
export function endSession() {
  queryClient.setQueryData(ME_KEY, null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
}
