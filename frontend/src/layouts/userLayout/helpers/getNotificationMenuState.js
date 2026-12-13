/** Phân loại trạng thái hiển thị của menu chuông thông báo (R1); tránh báo khách khi đang khôi phục phiên và tránh báo rỗng khi offline. */
export function getNotificationMenuState({ isAuthLoading = false, isAuthenticated, isLoading, isError, fetchStatus, count = 0 }) {
  if (isAuthLoading) return 'loading';
  if (!isAuthenticated) return 'guest';
  if (isLoading) return 'loading';
  if (isError) return 'error';
  if (count > 0) return 'data';
  if (fetchStatus === 'paused') return 'offline';
  return 'empty';
}
