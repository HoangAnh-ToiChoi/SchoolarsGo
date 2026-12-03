import { ELIGIBILITY_VIEW } from '~/pages/scholarshipDetail/constants';

/**
 * Khối "Bạn có đủ điều kiện?" đang ở trạng thái nào. Chưa khôi phục xong phiên thì chờ (không mời đăng nhập nhầm);
 * query bị tạm dừng vì mất mạng (fetchStatus 'paused') thì báo chờ mạng thay vì để thẻ trống.
 * Đã có kết quả thì giữ kết quả kể cả khi lần tải lại sau bị lỗi.
 */
export function getEligibilityView({ isAuthLoading, isAuthenticated, query }) {
  if (isAuthLoading) return ELIGIBILITY_VIEW.loading;
  if (!isAuthenticated) return ELIGIBILITY_VIEW.guest;
  if (query.data) return ELIGIBILITY_VIEW.result;
  if (query.isError) return ELIGIBILITY_VIEW.error;
  if (query.fetchStatus === 'paused') return ELIGIBILITY_VIEW.offline;

  return ELIGIBILITY_VIEW.loading;
}
