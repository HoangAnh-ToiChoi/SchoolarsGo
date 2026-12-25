import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/20/solid';

import Pagination from '~/components/pagination';
import SlowLoading from '~/components/slowLoading';
import StatusPanel from '~/components/statusPanel';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { SKELETON_ROWS } from '~/utils/constants';

const FRAME_CLASS = 'relative w-full max-w-full min-w-0 overflow-hidden rounded-tile border border-line bg-surface';
const MOBILE_SKELETON_COUNT = 4;

function SkeletonRows({ cells }) {
  return Array.from({ length: SKELETON_ROWS }, (_, row) => (
    <tr key={row}>
      {Array.from({ length: cells }, (_unused, cell) => (
        <td key={cell} className="px-4 py-5"><Skeleton className="h-4 w-3/4" /></td>
      ))}
    </tr>
  ));
}

function MobileSkeletonCards() {
  return (
    <div role="status" aria-label="Đang tải danh sách" className="divide-y divide-line-soft">
      {Array.from({ length: MOBILE_SKELETON_COUNT }, (_, idx) => (
        <div key={idx} className="space-y-2.5 p-4">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3.5 w-1/2" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-6 w-20 rounded-pill" />
            <Skeleton className="h-6 w-24 rounded-pill" />
          </div>
        </div>
      ))}
    </div>
  );
}

function RefreshBanner({ isOffline, message, onRetry }) {
  const Icon = isOffline ? SignalSlashIcon : ExclamationCircleIcon;
  const text = isOffline
    ? 'Đang chờ kết nối mạng — đang hiển thị dữ liệu trước đó.'
    : message || 'Không tải được dữ liệu mới, đang hiển thị dữ liệu trước đó.';

  return (
    <div
      role={isOffline ? 'status' : 'alert'}
      className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-ui ${
        isOffline ? 'border-line bg-canvas text-fg-secondary' : 'border-urgent-line bg-urgent-bg text-urgent-fg'
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{text}</span>
      </span>
      <Button type="button" variant="outline" size="sm" onClick={() => onRetry()}>Thử lại</Button>
    </div>
  );
}

/**
 * Khung bảng của mọi trang danh sách: khung chờ, mất mạng, lỗi (kể cả khi đang giữ placeholderData),
 * thẻ dọc không cuộn ngang trên mobile (< md) khi truyền mobileCards, và bảng desktop (md+) + phân trang.
 */
export default function DataTable({
  columns, caption, emptyText, isLoading, isOffline, isStale, error, refreshError, isRefreshOffline,
  onRetry, isEmpty, meta, setPage, mobileCards, children,
}) {
  const isSlow = useSlowLoading(isLoading);
  if (isOffline || error) {
    return <div className={FRAME_CLASS}><StatusPanel isOffline={isOffline} message={error?.message} onRetry={onRetry} /></div>;
  }

  const hasMobileView = mobileCards !== undefined;

  return (
    <>
      {isSlow && <div className="mb-4"><SlowLoading /></div>}
      <div className={FRAME_CLASS} aria-busy={isLoading || isStale}>
        {(isRefreshOffline || refreshError) && (
          <RefreshBanner isOffline={isRefreshOffline} message={refreshError?.message} onRetry={onRetry} />
        )}

        {hasMobileView && (
          <div className="md:hidden">
            {isLoading && <MobileSkeletonCards />}
            {!isLoading && isEmpty && <p className="px-4 py-12 text-center text-ui text-fg-muted">{emptyText}</p>}
            {!isLoading && !isEmpty && (
              <ul aria-label={caption} className={`divide-y divide-line-soft transition-opacity ${isStale ? 'opacity-50' : ''}`}>
                {mobileCards}
              </ul>
            )}
          </div>
        )}

        <div className={hasMobileView ? 'hidden overflow-x-auto md:block' : 'overflow-x-auto'}>
          <table className="w-full min-w-table text-ui">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-line bg-canvas/70">
                {columns.map(({ label, isRight }) => (
                  <th key={label} scope="col" className={`whitespace-nowrap px-4 py-3 text-label font-semibold text-fg-muted ${isRight ? 'text-right' : 'text-left'}`}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y divide-line-soft transition-opacity ${isStale ? 'opacity-50' : ''}`}>
              {isLoading && <SkeletonRows cells={columns.length} />}
              {!isLoading && isEmpty && (
                <tr><td colSpan={columns.length} className="px-4 py-14 text-center text-fg-muted">{emptyText}</td></tr>
              )}
              {!isLoading && children}
            </tbody>
          </table>
        </div>
        {!isLoading && meta.totalPages > 1 && <Pagination meta={meta} setPage={setPage} />}
      </div>
    </>
  );
}
