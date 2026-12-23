/**
 * Query đang chờ mạng và chưa có gì để hiện. TanStack Query dừng ở fetchStatus 'paused' khi mất mạng,
 * lúc đó isLoading và isError đều false nên dễ bị nhầm thành danh sách rỗng.
 */
export function isQueryOffline({ isLoading, isError, fetchStatus }, hasData) {
  return !isLoading && !isError && fetchStatus === 'paused' && !hasData;
}
