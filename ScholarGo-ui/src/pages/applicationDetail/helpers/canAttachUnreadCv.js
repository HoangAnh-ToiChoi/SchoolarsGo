/**
 * AI không đọc được CV nhưng vẫn nên cho gắn vào đơn để người dùng không kẹt sát hạn:
 * hết lượt trong ngày (429), CV dạng ảnh scan (422), AI hoặc máy chủ lỗi (5xx). File sai (400) thì chặn.
 */
export function canAttachUnreadCv(error) {
  const status = error?.status ?? 0;
  return status === 429 || status === 422 || status >= 500;
}
