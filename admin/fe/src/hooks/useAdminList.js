import { keepPreviousData, useQuery } from '@tanstack/react-query';

import adminService from '~/services/admin.service';
import { toPage } from '~/utils/apiPayload';
import { EMPTY_META } from '~/utils/constants';

/** Một trang danh sách quản trị, trả sẵn props trạng thái cho <DataTable>. */
export function useAdminList(resource, filters) {
  const query = useQuery({
    queryKey: [resource, filters],
    queryFn: () => adminService.getList(resource, filters).then(toPage),
    // Sang trang khác vẫn giữ bảng cũ cho tới khi có dữ liệu mới
    placeholderData: keepPreviousData,
  });
  const items = query.data?.items ?? [];

  const hasData = Boolean(query.data);

  return {
    items,
    tableProps: {
      isLoading: query.isPending && query.fetchStatus !== 'paused',
      isOffline: query.isPending && query.fetchStatus === 'paused',
      isStale: query.isPlaceholderData,
      error: hasData ? null : query.error,
      refreshError: hasData && query.isError ? query.error : null,
      isRefreshOffline: hasData && query.isFetching && query.fetchStatus === 'paused',
      onRetry: query.refetch,
      isEmpty: items.length === 0,
      meta: query.data?.meta ?? EMPTY_META,
    },
  };
}
