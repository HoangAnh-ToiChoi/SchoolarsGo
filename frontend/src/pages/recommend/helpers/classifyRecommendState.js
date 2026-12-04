import { RECOMMEND_PROFILE_ERROR_CODES } from '~/pages/recommend/constants';

/** Phân loại trạng thái hiển thị của trang Gợi ý cho bạn để component chỉ cần switch theo Guard Clause. */
export function classifyRecommendState({ isLoading, error, items }) {
  if (isLoading) return 'loading';

  if (error) {
    if (RECOMMEND_PROFILE_ERROR_CODES.includes(error.code)) return 'incomplete_profile';
    return 'error';
  }

  if (!Array.isArray(items) || items.length === 0) return 'empty';
  return 'data';
}
