import SlowLoading from '~/components/slowLoading';
import StatusPanel from '~/components/statusPanel';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { buildStatCards } from '~/pages/dashboard/helpers';
import { useSummary } from '~/pages/dashboard/hooks';
import { formatNumber } from '~/utils/format';

const CARD_CLASS = 'rounded-tile border border-line bg-surface p-5';
const GRID_CLASS = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4';

export default function StatCards() {
  const { data, error, fetchStatus, refetch } = useSummary();
  const isOffline = !data && fetchStatus === 'paused';
  const isSlow = useSlowLoading(!data && !error && !isOffline);

  if (isOffline || (error && !data)) {
    return <div className={CARD_CLASS}><StatusPanel isOffline={isOffline} message={error?.message} onRetry={refetch} /></div>;
  }
  if (!data) {
    return (
      <div className="space-y-4">
        {isSlow && <SlowLoading />}
        <div role="status" aria-label="Đang tải số liệu" className={GRID_CLASS}>
          {[1, 2, 3, 4].map((key) => (
            <div key={key} className={CARD_CLASS}>
              <Skeleton className="h-4 w-24" /><Skeleton className="mt-3 h-8 w-20" /><Skeleton className="mt-3 h-4 w-36" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <dl className={GRID_CLASS}>
      {buildStatCards(data).map(({ label, value, note }) => (
        <div key={label} className={CARD_CLASS}>
          <dt className="text-ui font-medium text-fg-muted">{label}</dt>
          <dd className="mt-1 text-display-sm text-heading">{formatNumber(value)}</dd>
          <dd className="mt-1 text-label text-fg-muted">{note}</dd>
        </div>
      ))}
    </dl>
  );
}
