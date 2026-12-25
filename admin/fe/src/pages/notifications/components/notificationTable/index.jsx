import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import { Badge } from '~/components/ui/badge';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import { LEVEL_LABELS, NOTIFICATION_COLUMNS, NOTIFICATION_SELECTS, TYPE_LABELS } from '~/pages/notifications/constants';
import { formatDateTime } from '~/utils/format';
import { labelOf } from '~/utils/scholarship';

// Người dùng làm gì với thông báo: "Không quan tâm" > đã mở > đã đọc
function feedbackText({ dismissed_at: dismissedAt, opened_at: openedAt, read_at: readAt }) {
  if (dismissedAt) return 'Không quan tâm';
  if (openedAt) return `Đã mở ${formatDateTime(openedAt)}`;
  return readAt ? 'Đã đọc' : 'Chưa đọc';
}

function NotificationRow({ notification }) {
  const { email, type, match_level: level, scholarship_title: title, created_at: createdAt } = notification;
  const label = type === 'new_match' && level ? LEVEL_LABELS[level] : labelOf(TYPE_LABELS, type);
  return (
    <tr>
      <td className="max-w-xs truncate px-4 py-3 font-semibold text-heading">{email}</td>
      <td className="px-4 py-3"><Badge variant={type === 'deadline' ? 'soon' : 'open'}>{label}</Badge></td>
      <td className="max-w-sm truncate px-4 py-3" title={title}>{title}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(createdAt)}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{feedbackText(notification)}</td>
    </tr>
  );
}

function NotificationCard({ notification }) {
  const { email, type, match_level: level, scholarship_title: title, created_at: createdAt } = notification;
  const label = type === 'new_match' && level ? LEVEL_LABELS[level] : labelOf(TYPE_LABELS, type);
  return (
    <li className="space-y-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-ui font-semibold text-heading">{email}</p>
        <Badge variant={type === 'deadline' ? 'soon' : 'open'}>{label}</Badge>
      </div>
      <p className="break-words text-ui text-fg-secondary">{title}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2 text-label text-fg-muted">
        <span>{formatDateTime(createdAt)}</span>
        <span>{feedbackText(notification)}</span>
      </div>
    </li>
  );
}

export default function NotificationTable() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('notifications', filters);

  return (
    <section aria-labelledby="notificationTitle">
      <h2 id="notificationTitle" className="mb-3 text-block-title text-heading">Thông báo trong chuông ({tableProps.meta.total})</h2>
      <ListToolbar searchLabel="Tìm theo email hoặc học bổng" selects={NOTIFICATION_SELECTS} {...toolbarProps} />
      <DataTable
        columns={NOTIFICATION_COLUMNS}
        caption="Thông báo đã gửi"
        emptyText="Chưa có thông báo nào"
        setPage={setPage}
        mobileCards={items.map((notification) => <NotificationCard key={notification.id} notification={notification} />)}
        {...tableProps}
      >
        {items.map((notification) => <NotificationRow key={notification.id} notification={notification} />)}
      </DataTable>
    </section>
  );
}
