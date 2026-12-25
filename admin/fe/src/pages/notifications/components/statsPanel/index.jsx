import SlowLoading from '~/components/slowLoading';
import StatusPanel from '~/components/statusPanel';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { OUTBOX_STATUS_LABELS, STATS_LABELS } from '~/pages/notifications/constants';
import { useNotificationStats } from '~/pages/notifications/hooks/useNotificationStats';
import { formatNumber } from '~/utils/format';

const PANEL_CLASS = 'mb-6 rounded-tile border border-line bg-surface p-5';
const rateText = (rate) => (rate === null ? '–' : `${rate}%`);
const hasDismissRate = (key) => key === 'profile' || key === 'interest';

function LoadingRows() {
  return (
    <div role="status" aria-label="Đang tải hiệu quả thông báo" className="mt-4 space-y-3">
      {[1, 2, 3, 4].map((key) => <Skeleton key={key} className="h-5 w-full" />)}
    </div>
  );
}

// Hiệu quả từng mức: thẻ gọn trên mobile (< sm, không cuộn ngang), bảng rõ ràng trên sm+
export default function StatsPanel() {
  const { data, error, fetchStatus, refetch } = useNotificationStats();
  const isOffline = !data && fetchStatus === 'paused';
  const isSlow = useSlowLoading(!data && !error && !isOffline);

  return (
    <section aria-labelledby="statsTitle" className={PANEL_CLASS}>
      <h2 id="statsTitle" className="text-block-title text-heading">Hiệu quả {data ? `${data.days} ngày qua` : ''}</h2>
      <p className="mt-1 text-ui text-fg-muted">Tỉ lệ mở = bấm vào thông báo ở chuông hoặc mail. “Không quan tâm” chỉ có ở mức 2, 3.</p>
      {isSlow && <div className="mt-4"><SlowLoading /></div>}
      {(isOffline || (error && !data)) && <StatusPanel isOffline={isOffline} message={error?.message} onRetry={refetch} />}
      {!data && !error && !isOffline && <LoadingRows />}
      {data && (
        <>
          <ul aria-label="Hiệu quả từng loại thông báo" className="mt-4 space-y-2.5 sm:hidden">
            {data.levels.map((row) => (
              <li key={row.key} className="rounded-inner border border-line p-3.5">
                <p className="text-ui font-semibold text-heading">{STATS_LABELS[row.key]}</p>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-label">
                  <div><dt className="text-fg-muted">Đã tạo</dt><dd className="font-semibold text-heading">{formatNumber(row.created)}</dd></div>
                  <div><dt className="text-fg-muted">Tỉ lệ mở</dt><dd className="font-semibold text-heading">{rateText(row.openRate)}</dd></div>
                  <div><dt className="text-fg-muted">Bỏ qua</dt><dd className="font-semibold text-heading">{hasDismissRate(row.key) ? rateText(row.dismissRate) : '–'}</dd></div>
                </dl>
              </li>
            ))}
          </ul>

          <div className="mt-4 hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-ui">
              <caption className="sr-only">Hiệu quả từng loại thông báo</caption>
              <thead className="text-label text-fg-muted">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">Loại</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Đã tạo</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Tỉ lệ mở</th>
                  <th scope="col" className="py-2 font-medium">Không quan tâm</th>
                </tr>
              </thead>
              <tbody>
                {data.levels.map((row) => (
                  <tr key={row.key} className="border-t border-line">
                    <th scope="row" className="py-2.5 pr-4 font-semibold text-heading">{STATS_LABELS[row.key]}</th>
                    <td className="py-2.5 pr-4">{formatNumber(row.created)}</td>
                    <td className="py-2.5 pr-4">{rateText(row.openRate)}</td>
                    <td className="py-2.5">{hasDismissRate(row.key) ? rateText(row.dismissRate) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-ui">
            {Object.entries(data.outbox).map(([status, total]) => (
              <div key={status} className="flex gap-1.5">
                <dt className="text-fg-muted">Mail {OUTBOX_STATUS_LABELS[status].toLowerCase()}:</dt>
                <dd className="font-semibold text-heading">{formatNumber(total)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}
