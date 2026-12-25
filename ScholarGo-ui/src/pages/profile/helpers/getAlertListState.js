/** Phân loại trạng thái hiển thị cho danh sách theo dõi học bổng; tránh rơi về empty khi query bị paused vì mất mạng. */
export function getAlertListState({ isLoading, isError, fetchStatus, count = 0 }) {
  if (isLoading) return 'loading';
  if (isError) return 'error';
  if (count > 0) return 'data';
  if (fetchStatus === 'paused') return 'offline';
  return 'empty';
}
