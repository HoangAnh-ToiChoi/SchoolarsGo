import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import { Badge } from '~/components/ui/badge';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import { OUTBOX_COLUMNS, OUTBOX_SELECTS, OUTBOX_STATUS_BADGE, OUTBOX_STATUS_LABELS } from '~/pages/notifications/constants';
import { formatDateTime } from '~/utils/format';
import { labelOf } from '~/utils/scholarship';

function OutboxRow({ mail }) {
  const { to_email: email, subject, status, attempts, last_error: lastError, created_at: createdAt, sent_at: sentAt } = mail;
  return (
    <tr>
      <td className="max-w-xs truncate px-4 py-3 font-semibold text-heading">{email}</td>
      <td className="max-w-sm truncate px-4 py-3" title={subject}>{subject}</td>
      <td className="px-4 py-3">
        <Badge variant={OUTBOX_STATUS_BADGE[status]}>{labelOf(OUTBOX_STATUS_LABELS, status)}</Badge>
        {lastError && <p className="mt-1 max-w-xs truncate text-label text-fg-muted" title={lastError}>{lastError}</p>}
      </td>
      <td className="px-4 py-3">{attempts}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(sentAt ?? createdAt)}</td>
    </tr>
  );
}

function OutboxCard({ mail }) {
  const { to_email: email, subject, status, attempts, last_error: lastError, created_at: createdAt, sent_at: sentAt } = mail;
  return (
    <li className="space-y-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-ui font-semibold text-heading">{email}</p>
        <Badge variant={OUTBOX_STATUS_BADGE[status]}>{labelOf(OUTBOX_STATUS_LABELS, status)}</Badge>
      </div>
      <p className="break-words text-ui text-fg-secondary">{subject}</p>
      {lastError && <p className="break-words text-label text-urgent-fg">{lastError}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2 text-label text-fg-muted">
        <span>Thử: {attempts} lần</span>
        <span>{formatDateTime(sentAt ?? createdAt)}</span>
      </div>
    </li>
  );
}

// Mỗi mail đi qua hàng đợi: gửi lỗi thì tự thử lại 1 / 5 / 30 / 120 phút, quá 5 lần thì "Lỗi, đã bỏ"
export default function OutboxTable() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('notifications/outbox', filters);

  return (
    <section aria-labelledby="outboxTitle" className="mt-8">
      <h2 id="outboxTitle" className="mb-3 text-block-title text-heading">Nhật ký gửi mail</h2>
      <ListToolbar searchLabel="Tìm theo email hoặc tiêu đề" selects={OUTBOX_SELECTS} {...toolbarProps} />
      <DataTable
        columns={OUTBOX_COLUMNS}
        caption="Mail trong hàng đợi"
        emptyText="Chưa có mail nào"
        setPage={setPage}
        mobileCards={items.map((mail) => <OutboxCard key={mail.id} mail={mail} />)}
        {...tableProps}
      >
        {items.map((mail) => <OutboxRow key={mail.id} mail={mail} />)}
      </DataTable>
    </section>
  );
}
