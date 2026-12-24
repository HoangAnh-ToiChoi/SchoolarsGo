import StatusPanel from '~/components/statusPanel';
import { Skeleton } from '~/components/ui/skeleton';
import { OUTBOX_STATUS_LABELS, STATS_LABELS } from '~/pages/notifications/constants';
import { useNotificationStats } from '~/pages/notifications/hooks/useNotificationStats';
import { formatNumber } from '~/utils/format';

const PANEL_CLASS = 'mb-6 rounded-tile border border-line bg-surface p-5';
const rateText = (rate) => (rate === null ? '–' : `${rate}%`);

function LoadingRows() {
  return (
    <div role="status" aria-label="Đang tải hiệu quả thông báo" className="mt-4 space-y-3">
      {[1, 2, 3, 4].map((key) => <Skeleton key={key} className="h-5 w-full" />)}
    </div>
  );
}

// Hiệu quả từng mức: thầy hỏi "mức 3 có đoán đúng không?" thì nhìn tỉ lệ mở và tỉ lệ "Không quan tâm"
export default function StatsPanel() {
  const { data, error, fetchStatus, refetch } = useNotificationStats();
  const isOffline = !data && fetchStatus === 'paused';

  return (
    <section aria-labelledby="statsTitle" className={PANEL_CLASS}>
      <h2 id="statsTitle" className="text-base font-semibold text-heading">Hiệu quả {data ? `${data.days} ngày qua` : ''}</h2>
      <p className="mt-1 text-sm text-fg-muted">Tỉ lệ mở = bấm vào thông báo ở chuông hoặc mail. "Không quan tâm" chỉ có ở mức 2, 3.</p>
      {(isOffline || (error && !data)) && <StatusPanel isOffline={isOffline} message={error?.message} onRetry={refetch} />}
      {!data && !error && !isOffline && <LoadingRows />}
      {data && (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <caption className="sr-only">Hiệu quả từng loại thông báo</caption>
              <thead className="text-fg-muted">
                <tr><th scope="col" className="py-2 pr-4 font-medium">Loại</th><th scope="col" className="py-2 pr-4 font-medium">Đã tạo</th><th scope="col" className="py-2 pr-4 font-medium">Tỉ lệ mở</th><th scope="col" className="py-2 font-medium">Không quan tâm</th></tr>
              </thead>
              <tbody>
                {data.levels.map((row) => (
                  <tr key={row.key} className="border-t border-line">
                    <th scope="row" className="py-2 pr-4 font-semibold text-heading">{STATS_LABELS[row.key]}</th>
                    <td className="py-2 pr-4">{formatNumber(row.created)}</td>
                    <td className="py-2 pr-4">{rateText(row.openRate)}</td>
                    <td className="py-2">{row.key === 'profile' || row.key === 'interest' ? rateText(row.dismissRate) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {Object.entries(data.outbox).map(([status, total]) => (
              <div key={status} className="flex gap-1.5"><dt className="text-fg-muted">Mail {OUTBOX_STATUS_LABELS[status].toLowerCase()}:</dt><dd className="font-semibold text-heading">{formatNumber(total)}</dd></div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}
