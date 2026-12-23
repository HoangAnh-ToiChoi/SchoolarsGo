// Phân loại trạng thái khối "Học bổng đang mở" trên Landing Page (gồm cả trạng thái chờ mạng khi query paused)
export function classifyLivePreviewState({ isLoading, isError, fetchStatus, items }) {
  if (Array.isArray(items) && items.length > 0) return 'data';
  if (fetchStatus === 'paused') return 'offline';
  if (isLoading) return 'loading';
  if (isError) return 'error';
  return 'empty';
}
