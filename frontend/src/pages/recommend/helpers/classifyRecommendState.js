import { RECOMMEND_PROFILE_ERROR_CODES } from '~/pages/recommend/constants';

/** Phân loại trạng thái hiển thị của trang Gợi ý cho bạn; ưu tiên dữ liệu đang có, kiểm paused để tránh báo rỗng khi mất mạng. */
export function classifyRecommendState({ isLoading, fetchStatus, error, items }) {
  if (isLoading) return 'loading';

  if (error) {
    if (RECOMMEND_PROFILE_ERROR_CODES.includes(error.code)) return 'incomplete_profile';
    return 'error';
  }

  if (Array.isArray(items) && items.length > 0) return 'data';
  if (fetchStatus === 'paused') return 'offline';

  return 'empty';
}
