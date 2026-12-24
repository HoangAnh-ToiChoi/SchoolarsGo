import PageTitle from '~/components/pageTitle';
import NotificationTable from '~/pages/notifications/components/notificationTable';
import OutboxTable from '~/pages/notifications/components/outboxTable';
import RunJobPanel from '~/pages/notifications/components/runJobPanel';
import StatsPanel from '~/pages/notifications/components/statsPanel';

export default function NotificationsPage() {
  return (
    <>
      <PageTitle title="Thông báo" description="Luồng thông báo: 3 mức báo học bổng mới + nhắc hạn, vào chuông và mail theo kênh sinh viên chọn" />
      <RunJobPanel />
      <StatsPanel />
      <NotificationTable />
      <OutboxTable />
    </>
  );
}
