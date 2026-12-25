import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import PageTitle from '~/components/pageTitle';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import { ACTION_LABELS, AUDIT_COLUMNS, AUDIT_SELECTS } from '~/pages/auditLogs/constants';
import { getDetailText } from '~/pages/auditLogs/helpers';
import { formatDateTime } from '~/utils/format';
import { labelOf } from '~/utils/scholarship';

function AuditRow({ log }) {
  const detail = getDetailText(log);
  return (
    <tr>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(log.created_at)}</td>
      <td className="max-w-xs truncate px-4 py-3">{log.admin_email}</td>
      <td className="px-4 py-3">
        <p className="font-semibold text-heading">{labelOf(ACTION_LABELS, log.action)}</p>
        {detail && <p className="text-label text-fg-muted">{detail}</p>}
      </td>
      <td className="max-w-sm truncate px-4 py-3" title={log.target_label}>{log.target_label}</td>
      <td className="whitespace-nowrap px-4 py-3 text-label text-fg-muted">{log.ip}</td>
    </tr>
  );
}

function AuditCard({ log }) {
  const detail = getDetailText(log);
  return (
    <li className="space-y-2 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-ui font-semibold text-heading">{labelOf(ACTION_LABELS, log.action)}</p>
        <span className="text-label text-fg-muted">{formatDateTime(log.created_at)}</span>
      </div>
      {detail && <p className="break-words text-label text-fg-muted">{detail}</p>}
      {log.target_label && <p className="break-words text-ui text-fg-secondary">{log.target_label}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2 text-label text-fg-muted">
        <span className="truncate">{log.admin_email}</span>
        {log.ip && <span>IP: {log.ip}</span>}
      </div>
    </li>
  );
}

export default function AuditLogsPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('auditLogs', filters);

  return (
    <>
      <PageTitle title="Nhật ký" total={tableProps.meta.total} unit="thao tác" description="Ai đã khóa, sửa, xóa gì. Không sửa hay xóa được" />
      <ListToolbar selects={AUDIT_SELECTS} {...toolbarProps} />
      <DataTable
        columns={AUDIT_COLUMNS}
        caption="Nhật ký thao tác của quản trị viên"
        emptyText="Chưa có thao tác nào được ghi"
        setPage={setPage}
        mobileCards={items.map((log) => <AuditCard key={log.id} log={log} />)}
        {...tableProps}
      >
        {items.map((log) => <AuditRow key={log.id} log={log} />)}
      </DataTable>
    </>
  );
}
