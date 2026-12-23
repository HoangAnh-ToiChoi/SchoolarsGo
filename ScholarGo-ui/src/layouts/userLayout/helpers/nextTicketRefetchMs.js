// Vé Realtime sống 15 phút (BE: channels/): xin vé mới trước khi hết hạn chừng này, để kênh không bị rớt giữa chừng
export const TICKET_REFRESH_MARGIN_MS = 60 * 1000;
// Vé lỗi hoặc sắp hết hạn thì cũng không xin dồn dập hơn mức này
export const TICKET_MIN_REFRESH_MS = 30 * 1000;

/** Còn bao lâu nữa thì xin vé mới. Chưa có vé hoặc `expires_at` hỏng thì dùng mức tối thiểu. */
export function nextTicketRefetchMs(expiresAt, now = Date.now()) {
  const expiresMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresMs)) return TICKET_MIN_REFRESH_MS;

  const untilRefresh = expiresMs - TICKET_REFRESH_MARGIN_MS - now;
  return Math.max(untilRefresh, TICKET_MIN_REFRESH_MS);
}
