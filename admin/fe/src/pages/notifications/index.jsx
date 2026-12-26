import PageTitle from '~/components/pageTitle';
import NotificationTable from '~/pages/notifications/components/notificationTable';
import OutboxTable from '~/pages/notifications/components/outboxTable';
import RunJobPanel from '~/pages/notifications/components/runJobPanel';
import StatsPanel from '~/pages/notifications/components/statsPanel';

export default function NotificationsPage() {
  return (
    <>
      <PageTitle title="Thông báo" description="Báo học bổng mới mỗi Chủ nhật, nhắc hạn nộp, mời quay lại khi vắng 3 ngày và 14 ngày; vào chuông và mail theo kênh sinh viên chọn" />
      <RunJobPanel />
      <StatsPanel />
      <NotificationTable />
      <OutboxTable />
    </>
  );
}
