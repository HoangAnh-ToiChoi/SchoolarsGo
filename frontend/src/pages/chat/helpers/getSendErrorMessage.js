import { SEND_FAILED_MESSAGE, TURN_IN_PROGRESS_MESSAGE } from '~/pages/chat/constants';

const TURN_IN_PROGRESS = 'CHAT_TURN_IN_PROGRESS';

/** Câu báo lỗi khi gửi tin thất bại trước khi stream (lỗi HTTP, mất mạng). Lỗi đọc err.status như apiClient. */
export function getSendErrorMessage(err) {
  // fetch mất mạng ném TypeError không có status
  if (!err?.status) return 'Không thể kết nối máy chủ, vui lòng kiểm tra kết nối internet.';
  // Mỗi người một lượt một lúc: thường gặp khi đang hỏi ở tab khác
  if (err.code === TURN_IN_PROGRESS) return TURN_IN_PROGRESS_MESSAGE;
  return err.message || SEND_FAILED_MESSAGE;
}
