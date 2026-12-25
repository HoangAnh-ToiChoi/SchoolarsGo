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

  return {
    items,
    tableProps: {
      isLoading: query.isPending && query.fetchStatus !== 'paused',
      isOffline: query.isPending && query.fetchStatus === 'paused',
      isStale: query.isPlaceholderData,
      error: query.data ? null : query.error,
      onRetry: query.refetch,
      isEmpty: items.length === 0,
      meta: query.data?.meta ?? EMPTY_META,
    },
  };
}
