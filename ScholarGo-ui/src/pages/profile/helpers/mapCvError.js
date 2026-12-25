const CV_BAD_FILE_CODES = ['CV_MISSING_FILE', 'CV_INVALID_FILE', 'FILE_TOO_LARGE', 'UPLOAD_INVALID', 'UPLOAD_LIMIT_EXCEEDED'];
const CV_AI_BAD_GATEWAY_CODES = ['AI_FAILED', 'AI_BAD_RESPONSE'];

/** Đổi lỗi từ POST /profile/cv sang thông điệp theo HTTP status và mã lỗi backend. */
export function mapCvError(error) {
  const status = error?.status ?? 0;
  const code = error?.code || '';

  if (status === 422 || code === 'CV_SCANNED') {
    return {
      status: 422,
      code: code || 'CV_SCANNED',
      title: 'Không đọc được chữ từ CV',
      message: 'CV đang ở dạng ảnh scan nên hệ thống không trích xuất được văn bản. Vui lòng chọn PDF có chữ hoặc file DOCX.',
      canRetry: true,
    };
  }

  if (status === 400 || CV_BAD_FILE_CODES.includes(code)) {
    return {
      status: 400,
      code: code || 'CV_INVALID_FILE',
      title: 'File CV không hợp lệ',
      message: error?.message || 'File không đúng định dạng .pdf/.docx, bị hỏng hoặc vượt quá 5MB.',
      canRetry: true,
    };
  }

  if (status === 429 || code === 'TOO_MANY_REQUESTS') {
    return {
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      title: 'Đã hết lượt đọc CV hôm nay',
      message: error?.message || 'Bạn đã dùng hết lượt đọc CV trong ngày. Vui lòng thử lại sau.',
      canRetry: true,
    };
  }

  if (status === 502 || CV_AI_BAD_GATEWAY_CODES.includes(code)) {
    return {
      status: 502,
      code: code || 'AI_FAILED',
      title: 'AI xử lý thất bại',
      message: 'Dịch vụ AI không phản hồi hoặc trả về dữ liệu chưa đọc được. Vui lòng thử lại.',
      canRetry: true,
    };
  }

  if (status === 503 || code === 'AI_UNAVAILABLE') {
    return {
      status: 503,
      code: 'AI_UNAVAILABLE',
      title: 'Dịch vụ AI tạm gián đoạn',
      message: 'Dịch vụ AI hiện chưa sẵn sàng. Vui lòng thử lại sau ít phút.',
      canRetry: true,
    };
  }

  if (status === 504 || code === 'CV_READ_TIMEOUT' || code === 'AI_TIMEOUT') {
    return {
      status: 504,
      code: code || 'AI_TIMEOUT',
      title: 'Quá thời gian xử lý',
      message: 'Quá trình đọc CV mất quá nhiều thời gian. Vui lòng thử lại.',
      canRetry: true,
    };
  }

  return {
    status,
    code: code || 'CV_ERROR',
    title: 'Không thể đọc CV',
    message: error?.message || 'Đã xảy ra lỗi kết nối máy chủ. Vui lòng thử lại.',
    canRetry: true,
  };
}
