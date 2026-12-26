/**
 * Query đang chờ mạng và chưa có gì để hiện. TanStack Query dừng ở fetchStatus 'paused' khi mất mạng,
 * lúc đó isLoading và isError đều false nên dễ bị nhầm thành danh sách rỗng.
 */
export function isQueryOffline({ isLoading, isError, fetchStatus }, hasData) {
  return !isLoading && !isError && fetchStatus === 'paused' && !hasData;
}

/**
 * Query hỏng và chưa có gì để hiện: chỉ lúc này mới thay cả khung bằng khối lỗi. Tải lại ở nền mà hỏng thì TanStack Query vẫn giữ
 * dữ liệu cũ (`isError` true, `data` còn): thay khung lúc đó là mất thứ người dùng đang đọc, chữ đang gõ, lượt đang chạy.
 */
export function isQueryFailed({ isError }, hasData) {
  return isError && !hasData;
}
