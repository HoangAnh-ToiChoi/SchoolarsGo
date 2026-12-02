import { BellSlashIcon, ExclamationCircleIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import AlertItem from '~/pages/profile/components/alertItem';

export default function AlertList({ alerts, isLoading, isError, onRetry }) {
  if (isLoading) {
    return (
      <div role="status" aria-label="Đang tải danh sách theo dõi" className="space-y-3">
        <Skeleton className="h-18 w-full rounded-inner" />
        <Skeleton className="h-18 w-full rounded-inner" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center p-6 text-center">
        <ExclamationCircleIcon className="size-8 text-urgent-fg" aria-hidden="true" />
        <p className="mt-2 text-sm font-medium text-heading">Không tải được danh sách theo dõi.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => onRetry()} className="mt-3">
          Thử lại
        </Button>
      </div>
    );
  }

  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-inner border border-dashed border-line p-8 text-center">
        <BellSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
        <p className="mt-2 font-medium text-heading">Chưa theo dõi bộ lọc nào</p>
        <p className="mt-1 text-xs text-fg-muted">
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
