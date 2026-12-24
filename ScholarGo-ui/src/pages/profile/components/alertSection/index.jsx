import AlertLimitPicker from '~/components/common/alertLimitPicker';
import AlertList from '~/pages/profile/components/alertList';
import NotificationPreferences from '~/pages/profile/components/notificationPreferences';
import { useAlertLimit, useAlerts } from '~/hooks/useAlerts';
import { useAccount, useSessions } from '~/hooks/useAuth';
import { ALERT_WEEKLY_LIMIT } from '~/pages/profile/constants';
import { useScrollToAnchor } from '~/pages/profile/hooks';
import { ALERTS_ANCHOR } from '~/utils/routes';

export default function AlertSection({ profile }) {
  const { data: alerts, isLoading, isLoadingError, fetchStatus, refetch } = useAlerts();
  const limit = useAlertLimit();
  // Hai khối phía trên đổi chiều cao khi tải xong
  const { isLoading: isAccountLoading } = useAccount();
  const { isLoading: isSessionsLoading } = useSessions();
  const ref = useScrollToAnchor(ALERTS_ANCHOR, !isAccountLoading && !isSessionsLoading);

  return (
    <section
      ref={ref}
      id={ALERTS_ANCHOR}
      aria-labelledby={`${ALERTS_ANCHOR}Title`}
      className="scroll-mt-sticky rounded-tile border border-line bg-surface p-6 shadow-tile sm:p-8"
    >
      <div className="border-b border-line pb-3">
        <h2 id={`${ALERTS_ANCHOR}Title`} className="text-lg font-semibold text-heading">Thông báo &amp; theo dõi</h2>
      </div>
      <div className="mt-4">
        <NotificationPreferences profile={profile} />
      </div>

      <div className="mt-6 border-t border-line pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-block-title text-heading">Theo dõi theo bộ lọc</h3>
          {alerts && (
            <span className="shrink-0 text-ui text-fg-muted">
              {alerts.length}/{limit}
              <span className="sr-only"> theo dõi</span>
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-ui text-heading">Theo dõi tối đa</span>
          {alerts && <AlertLimitPicker limit={limit} alerts={alerts} />}
          <span className="text-ui text-heading">bộ lọc</span>
        </div>
        <p className="mb-4 mt-2 text-ui text-fg-muted">
          Đủ rồi mà theo dõi thêm thì bộ lọc cũ nhất bị xóa. Mỗi theo dõi báo tối đa {ALERT_WEEKLY_LIMIT} học bổng mỗi tuần. Tắt rồi bật lại không báo bù.
        </p>
        <AlertList
          alerts={alerts ?? []}
          isLoading={isLoading}
          isError={isLoadingError}
          fetchStatus={fetchStatus}
          onRetry={refetch}
        />
      </div>
    </section>
  );
}
