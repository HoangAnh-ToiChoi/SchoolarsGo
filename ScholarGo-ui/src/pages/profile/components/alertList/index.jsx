import { BellSlashIcon, ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import AlertItem from '~/pages/profile/components/alertItem';
import { getAlertListState } from '~/pages/profile/helpers';

export default function AlertList({ alerts, isLoading, isError, fetchStatus, onRetry }) {
  const state = getAlertListState({ isLoading, isError, fetchStatus, count: alerts.length });

  if (state === 'loading') {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Đang tải danh sách theo dõi…</span>
        <Skeleton className="h-18 w-full rounded-inner" aria-hidden="true" />
        <Skeleton className="h-18 w-full rounded-inner" aria-hidden="true" />
      </div>
    );
  }

  if (state === 'offline') {
    return (
      <div role="status" className="flex flex-col items-center rounded-inner border border-dashed border-line p-6 text-center">
        <SignalSlashIcon className="size-8 text-soon-fg" aria-hidden="true" />
        <p className="mt-2 text-ui font-medium text-heading">Đang chờ kết nối mạng</p>
        <p className="mt-1 text-label text-fg-muted">
          Danh sách theo dõi sẽ tự tải lại ngay khi có mạng trở lại.
        </p>
        <Button type="button" variant="outline" onClick={() => onRetry()} className="mt-3 h-control">
          Thử lại
        </Button>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div role="alert" className="flex flex-col items-center p-6 text-center">
        <ExclamationCircleIcon className="size-8 text-urgent-fg" aria-hidden="true" />
        <p className="mt-2 text-ui font-medium text-heading">Không tải được danh sách theo dõi.</p>
        <Button type="button" variant="outline" onClick={() => onRetry()} className="mt-3 h-control">
          Thử lại
        </Button>
      </div>
    );
  }

  if (state === 'empty') {
    return (
      <div className="flex flex-col items-center rounded-inner border border-dashed border-line p-8 text-center">
        <BellSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
        <p className="mt-2 text-ui-lg font-medium text-heading">Chưa theo dõi bộ lọc nào</p>
        <p className="mt-1 text-label text-fg-muted">
          Bấm ô tìm kiếm trên đầu trang, chọn bộ lọc rồi bấm “Báo tôi khi có học bổng mới như thế này”.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {alerts.map((alert) => (
        <AlertItem key={alert.id} alert={alert} />
      ))}
    </ul>
  );
}
