import { useId } from 'react';

import StatusPanel from '~/components/statusPanel';
import { Skeleton } from '~/components/ui/skeleton';
import { formatNumber } from '~/utils/format';

// Bảng số ẩn cho trình đọc màn hình: SVG của recharts không đọc được
// sr-only đặt ở div bọc ngoài: <table> không co về 1px nên tự nó kéo dài trang, để lộ khoảng trắng
function HiddenTable({ title, rows, series }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{title}</caption>
        <thead><tr><th scope="col">Mốc</th>{series.map(({ key, name }) => <th key={key} scope="col">{name}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}><th scope="row">{row.label}</th>{series.map(({ key }) => <td key={key}>{formatNumber(row[key])}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Khung một biểu đồ: tiêu đề + khung chờ / lỗi / rỗng / dữ liệu.
 * query: kết quả useCharts() · rows: dữ liệu đã đổi nhãn · series: [{ key, name }]
 */
export default function ChartPanel({ title, note, query, rows = [], series, emptyText, className = '', children }) {
  const titleId = useId();
  const isOffline = !query.data && query.fetchStatus === 'paused';
  const hasError = query.error && !query.data;
  const isEmpty = rows.every((row) => series.every(({ key }) => row[key] === 0));

  let body = <><div aria-hidden="true" className="h-full">{children}</div><HiddenTable title={title} rows={rows} series={series} /></>;
  if (isEmpty) body = <p className="flex h-full items-center justify-center text-ui text-fg-muted">{emptyText}</p>;
  if (!query.data) body = <Skeleton className="h-full w-full rounded-inner" />;
  if (isOffline || hasError) body = <StatusPanel isOffline={isOffline} message={query.error?.message} onRetry={query.refetch} />;

  return (
    <section aria-labelledby={titleId} className={`min-w-0 rounded-tile border border-line bg-surface p-5 ${className}`}>
      <h2 id={titleId} className="text-card-title text-heading">{title}</h2>
      <p className="mt-0.5 text-label text-fg-muted">{note}</p>
      <div className="relative mt-4 h-chart">{body}</div>
    </section>
  );
}
