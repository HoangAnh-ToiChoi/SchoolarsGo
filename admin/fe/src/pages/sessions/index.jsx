import ConfirmDialog from '~/components/confirmDialog';
import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import PageTitle from '~/components/pageTitle';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import { SESSION_COLUMNS } from '~/pages/sessions/constants';
import { useSessionActions } from '~/pages/sessions/hooks';
import { formatDateTime } from '~/utils/format';

function SessionRow({ session, onRevoke, isPending }) {
  const { full_name: name, email, role, device_name: device, created_at: createdAt, last_used_at: lastUsedAt, is_current: isCurrent } = session;
  return (
    <tr>
      <td className="max-w-xs px-4 py-3">
        <p className="flex items-center gap-2 font-semibold text-heading">
          <span className="truncate">{name || '—'}</span>
          {role === 'admin' && <Badge variant="abroad">Quản trị viên</Badge>}
        </p>
        <p className="truncate text-label text-fg-muted">{email}</p>
      </td>
      <td className="px-4 py-3">{device || 'Không rõ'}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(createdAt)}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(lastUsedAt)}</td>
      <td className="whitespace-nowrap px-4 py-3 text-right">
        {isCurrent ? (
          <span className="text-label text-fg-muted">Phiên này</span>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={() => onRevoke(session)} aria-label={`Đăng xuất ${email} trên ${device}`}>Đăng xuất</Button>
        )}
      </td>
    </tr>
  );
}

function SessionCard({ session, onRevoke, isPending }) {
  const { full_name: name, email, role, device_name: device, created_at: createdAt, last_used_at: lastUsedAt, is_current: isCurrent } = session;
  return (
    <li className="space-y-2.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-ui font-semibold text-heading">{name || '—'}</p>
          <p className="truncate text-label text-fg-muted">{email}</p>
        </div>
        {role === 'admin' && <Badge variant="abroad">Quản trị viên</Badge>}
      </div>
      <p className="break-words text-ui text-fg-secondary">{device || 'Không rõ thiết bị'}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5 text-label text-fg-muted">
        <div className="space-y-0.5">
          <p>Đăng nhập: {formatDateTime(createdAt)}</p>
          <p>Hoạt động: {formatDateTime(lastUsedAt)}</p>
        </div>
        {isCurrent ? (
          <span className="text-label font-medium text-fg-muted">Phiên này</span>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={() => onRevoke(session)} aria-label={`Đăng xuất ${email} trên ${device}`}>Đăng xuất</Button>
        )}
      </div>
    </li>
  );
}

export default function SessionsPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('sessions', filters);
  const { askRevoke, isPending, dialogProps } = useSessionActions();

  return (
    <>
      <PageTitle title="Phiên đăng nhập" total={tableProps.meta.total} unit="phiên" description="Mỗi thiết bị đang đăng nhập là một phiên" />
      <ListToolbar searchLabel="Tìm theo email hoặc tên" {...toolbarProps} />
      <DataTable
        columns={SESSION_COLUMNS}
        caption="Phiên đang đăng nhập"
        emptyText="Không có phiên nào khớp"
        setPage={setPage}
        mobileCards={items.map((session) => <SessionCard key={session.id} session={session} onRevoke={askRevoke} isPending={isPending} />)}
        {...tableProps}
      >
        {items.map((session) => <SessionRow key={session.id} session={session} onRevoke={askRevoke} isPending={isPending} />)}
      </DataTable>
      <ConfirmDialog {...dialogProps} />
    </>
  );
}
