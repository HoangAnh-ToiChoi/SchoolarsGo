import Pagination from '~/components/pagination';
import SlowLoading from '~/components/slowLoading';
import StatusPanel from '~/components/statusPanel';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { SKELETON_ROWS } from '~/utils/constants';

const FRAME_CLASS = 'overflow-hidden rounded-tile border border-line bg-surface';

function SkeletonRows({ cells }) {
  return Array.from({ length: SKELETON_ROWS }, (_, row) => (
    <tr key={row}>
      {Array.from({ length: cells }, (_unused, cell) => (
        <td key={cell} className="px-4 py-5"><Skeleton className="h-4 w-3/4" /></td>
      ))}
    </tr>
  ));
}

/**
 * Khung bảng của mọi trang danh sách: khung chờ, mất mạng, lỗi (có nút thử lại), rỗng, dữ liệu + phân trang.
 * columns: [{ label, isRight }]; children là các <tr>. Trạng thái lấy từ useAdminList().tableProps.
 */
export default function DataTable({
  columns, caption, emptyText, isLoading, isOffline, isStale, error, onRetry, isEmpty, meta, setPage, children,
}) {
  const isSlow = useSlowLoading(isLoading);
  if (isOffline || error) {
    return <div className={FRAME_CLASS}><StatusPanel isOffline={isOffline} message={error?.message} onRetry={onRetry} /></div>;
  }

  return (
    <>
      {isSlow && <div className="mb-4"><SlowLoading /></div>}
      <div className={FRAME_CLASS} aria-busy={isLoading || isStale}>
        <div className="overflow-x-auto">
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
