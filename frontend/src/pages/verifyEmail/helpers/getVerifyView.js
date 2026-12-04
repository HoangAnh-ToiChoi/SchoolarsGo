// Trang xác minh đang ở trạng thái nào: thiếu token, đang xác minh, thành công, link hỏng / hết hạn, lỗi mạng
const LINK_ERRORS = ['INVALID_VERIFY_TOKEN', 'EXPIRED_VERIFY_TOKEN', 'VALIDATION_ERROR'];

export function getVerifyView({ token, isSuccess, error }) {
  if (!token) return 'badLink';
  if (isSuccess) return 'success';
  if (error) return LINK_ERRORS.includes(error.code) ? 'badLink' : 'networkError';
  return 'loading';
}
