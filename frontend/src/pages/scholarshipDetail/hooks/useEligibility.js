import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';

import { toPayload } from '~/utils/apiPayload';
import { buildLoginPath } from '~/utils/session';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { scholarshipService } from '~/services/scholarship.service';

/**
 * Dữ liệu khối "Bạn có đủ điều kiện?". API bắt buộc đăng nhập nên khách không gọi,
 * chỉ nhận đường dẫn đăng nhập quay lại đúng trang này.
 */
export function useEligibility(scholarshipId) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { pathname, search, hash } = useLocation();

  const query = useQuery({
    queryKey: ['eligibility', scholarshipId],
    queryFn: () => scholarshipService.getEligibility(scholarshipId).then(toPayload),
    enabled: isAuthenticated && Boolean(scholarshipId),
    // 404 (học bổng vừa bị gỡ) thì thử lại cũng vô ích
    retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
  });

  return {
    isAuthenticated,
    loginPath: buildLoginPath(pathname, search, hash),
    result: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
