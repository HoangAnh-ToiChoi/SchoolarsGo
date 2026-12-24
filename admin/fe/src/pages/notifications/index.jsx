import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import PageTitle from '~/components/pageTitle';
import { Badge } from '~/components/ui/badge';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import RunJobPanel from '~/pages/notifications/components/runJobPanel';
import { NOTIFICATION_COLUMNS, NOTIFICATION_SELECTS, TYPE_LABELS } from '~/pages/notifications/constants';
import { formatDateTime } from '~/utils/format';
import { labelOf } from '~/utils/scholarship';

function NotificationRow({ notification }) {
  const { email, type, scholarship_title: title, created_at: createdAt, read_at: readAt } = notification;
  return (
    <tr>
      <td className="max-w-xs truncate px-4 py-3 font-semibold text-heading">{email}</td>
      <td className="px-4 py-3"><Badge variant={type === 'deadline' ? 'soon' : 'open'}>{labelOf(TYPE_LABELS, type)}</Badge></td>
      <td className="max-w-sm truncate px-4 py-3" title={title}>{title}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(createdAt)}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(readAt) || 'Chưa đọc'}</td>
    </tr>
  );
}

export default function NotificationsPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('notifications', filters);

  return (
    <>
      <PageTitle title="Thông báo" total={tableProps.meta.total} unit="thông báo" description="Hệ thống tự gửi vào chuông của sinh viên" />
      <RunJobPanel />
      <ListToolbar searchLabel="Tìm theo email hoặc học bổng" selects={NOTIFICATION_SELECTS} {...toolbarProps} />
      <DataTable columns={NOTIFICATION_COLUMNS} caption="Thông báo đã gửi" emptyText="Chưa có thông báo nào" setPage={setPage} {...tableProps}>
        {items.map((notification) => <NotificationRow key={notification.id} notification={notification} />)}
      </DataTable>
    </>
  );
}
