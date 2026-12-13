/** Phân loại trạng thái hiển thị của menu chuông thông báo (R1); tránh báo rỗng nhầm khi offline. */
export function getNotificationMenuState({ isAuthenticated, isLoading, isError, fetchStatus, count = 0 }) {
  if (!isAuthenticated) return 'guest';
  if (isLoading) return 'loading';
  if (isError) return 'error';
  if (count > 0) return 'data';
  if (fetchStatus === 'paused') return 'offline';
  return 'empty';
}
