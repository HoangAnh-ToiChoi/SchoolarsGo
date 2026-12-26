import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { alertsQuery } from '~/hooks/useAlerts';
import { profileQuery } from '~/hooks/useProfile';
import { countriesQuery } from '~/hooks/useScholarship';
import { selectIsAuthenticated } from '~/store/slices/authSlice';

/**
 * Tải trước dữ liệu của bảng bộ lọc lúc người dùng rê chuột / đưa con trỏ tới nút mở, để bảng mở ra là có sẵn.
 * Dữ liệu còn mới thì TanStack Query bỏ qua, gọi nhiều lần không sao.
 */
export function usePrefetchFilterPanel() {
  const queryClient = useQueryClient();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return useCallback(() => {
    const queries = isAuthenticated ? [countriesQuery, alertsQuery, profileQuery] : [countriesQuery];
    queries.forEach((query) => queryClient.prefetchQuery(query));
  }, [queryClient, isAuthenticated]);
}
