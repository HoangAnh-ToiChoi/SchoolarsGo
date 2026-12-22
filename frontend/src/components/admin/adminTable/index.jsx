import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import AdminPagination from '~/components/admin/adminPagination';
import AdminSkeletonRow from '~/components/admin/adminSkeletonRow';
import { Button } from '~/components/ui/button';

// Khung bảng của trang quản trị UI 2.0: đủ 5 trạng thái (loading, offline, error, empty, data) + phân trang.
// columns: [{ label, align: 'text-left' | 'text-right' }]; children là các <tr> dữ liệu.
export default function AdminTable({
  columns,
  isLoading,
  isOffline = false,
  error,
  errorText,
  onRetry,
  skeletonCount,
  isEmpty,
  emptyText,
  meta,
  setPage,
  children,
}) {
  if (isOffline) {
    return (
      <div role="status" className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface p-12 text-center shadow-tile">
        <SignalSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
        <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
        <p className="mt-1 text-ui text-fg-muted">Dữ liệu quản trị sẽ tải lại ngay khi có mạng.</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-4">
            Thử lại
          </Button>
        )}
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center rounded-tile border border-line bg-surface p-12 text-center shadow-tile">
        <ExclamationCircleIcon className="size-8 text-urgent-fg" aria-hidden="true" />
        <p className="mt-3 text-block-title text-heading">{errorText}</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-4">
            Thử lại
          </Button>
        )}
      </div>
    );
  }

  let body = children;
  if (isEmpty) {
    body = (
      <tr>
        <td colSpan={columns.length} className="px-4 py-14 text-center text-ui text-fg-muted">
          {emptyText}
        </td>
      </tr>
    );
  }
  if (isLoading) {
    body = Array.from({ length: skeletonCount }).map((_, i) => <AdminSkeletonRow key={i} cells={columns.length} />);
  }

  return (
    <div className="overflow-hidden rounded-tile border border-line bg-surface shadow-tile">
      <div className="overflow-x-auto">
        <table className="w-full text-ui">
          <thead>
            <tr className="border-b border-line bg-canvas/70">
              {columns.map((col) => (
                <th
                  key={col.label}
                  className={`px-4 py-3.5 ${col.align} text-label font-semibold uppercase tracking-wider text-fg-muted`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">{body}</tbody>
        </table>
      </div>

      {!isLoading && meta.totalPages > 1 && <AdminPagination meta={meta} setPage={setPage} />}
    </div>
  );
}
