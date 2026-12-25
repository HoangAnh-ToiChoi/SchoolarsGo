import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';

import { useSlowLoading } from '~/hooks/useSlowLoading';
import { getEligibilityView } from '~/pages/scholarshipDetail/helpers';
import { ELIGIBILITY_VIEW } from '~/pages/scholarshipDetail/constants';
import { toPayload } from '~/utils/apiPayload';
import { ELIGIBILITY_KEY } from '~/utils/constants';
import { buildLoginPath } from '~/utils/session';
import { selectAuthLoading, selectIsAuthenticated } from '~/store/slices/authSlice';
import { scholarshipService } from '~/services/scholarship.service';

/**
 * Dữ liệu khối "Bạn có đủ điều kiện?". API bắt buộc đăng nhập nên khách không gọi,
 * chỉ nhận đường dẫn đăng nhập quay lại đúng trang này.
 */
export function useEligibility(scholarshipId) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isAuthLoading = useSelector(selectAuthLoading);
  const { pathname, search, hash } = useLocation();

  const query = useQuery({
    queryKey: [...ELIGIBILITY_KEY, scholarshipId],
    queryFn: () => scholarshipService.getEligibility(scholarshipId).then(toPayload),
    enabled: isAuthenticated && Boolean(scholarshipId),
    // 404 (học bổng vừa bị gỡ) thì thử lại cũng vô ích
    retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
  });

  const view = getEligibilityView({ isAuthLoading, isAuthenticated, query });
  const isSlow = useSlowLoading(view === ELIGIBILITY_VIEW.loading);

  return {
    view,
    isSlow,
    loginPath: buildLoginPath(pathname, search, hash),
    result: query.data,
    refetch: query.refetch,
  };
}
