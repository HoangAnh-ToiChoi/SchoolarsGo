import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';

// Khung một biểu đồ quản trị, đủ 5 trạng thái (loading, offline, error, empty, data)
export default function ChartPanel({ title, subtitle, isLoading, isOffline, isError, onRetry, isEmpty, children }) {
  return (
    <section className="rounded-tile border border-line bg-surface p-6 shadow-tile">
      <h2 className="text-card-title text-heading">{title}</h2>
      <p className="mt-0.5 text-label text-fg-muted">{subtitle}</p>

      <div className="mt-5">
        {isLoading ? (
          <div role="status" className="flex h-56 flex-col justify-end gap-3">
            <span className="sr-only">Đang tải biểu đồ</span>
            <Skeleton className="h-44 w-full rounded-inner" />
          </div>
        ) : isOffline || isError ? (
          <ChartNotice isOffline={isOffline} onRetry={onRetry} />
        ) : isEmpty ? (
          <div className="flex h-56 items-center justify-center rounded-inner border border-dashed border-line text-ui text-fg-muted">
            Chưa có dữ liệu thống kê
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function ChartNotice({ isOffline, onRetry }) {
  const Icon = isOffline ? SignalSlashIcon : ExclamationCircleIcon;

  return (
    <div
      role={isOffline ? 'status' : 'alert'}
      className={`flex h-56 flex-col items-center justify-center rounded-inner border ${isOffline ? 'border-dashed ' : ''}border-line text-center`}
    >
      <Icon className={`size-7 ${isOffline ? 'text-fg-muted' : 'text-urgent-fg'}`} aria-hidden="true" />
      <p className="mt-2 text-ui font-medium text-heading">
        {isOffline ? 'Đang chờ kết nối mạng' : 'Không tải được dữ liệu biểu đồ'}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-3">Thử lại</Button>
    </div>
  );
}
