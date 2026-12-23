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

export default function AuditLogsPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('auditLogs', filters);

  return (
    <>
      <PageTitle title="Nhật ký" total={tableProps.meta.total} unit="thao tác" description="Ai đã khóa, sửa, xóa gì. Không sửa hay xóa được" />
      <ListToolbar selects={AUDIT_SELECTS} {...toolbarProps} />
      <DataTable columns={AUDIT_COLUMNS} caption="Nhật ký thao tác của quản trị viên" emptyText="Chưa có thao tác nào được ghi" setPage={setPage} {...tableProps}>
        {items.map((log) => <AuditRow key={log.id} log={log} />)}
      </DataTable>
    </>
  );
}
