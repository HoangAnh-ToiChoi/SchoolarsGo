import DataTable from '~/components/dataTable';
import DeadlineBadge from '~/components/deadlineBadge';
import ListToolbar from '~/components/listToolbar';
import PageTitle from '~/components/pageTitle';
import { Badge } from '~/components/ui/badge';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import { APPLICATION_COLUMNS, APPLICATION_SELECTS, STATUS_BADGE } from '~/pages/applications/constants';
import { APPLICATION_STATUS_LABELS } from '~/utils/applicationStatus';
import { formatDateTime } from '~/utils/format';
import { labelOf } from '~/utils/scholarship';

function ApplicationRow({ application }) {
  const { full_name: name, email, scholarship_title: title, status, deadline, updated_at: updatedAt } = application;
  return (
    <tr>
      <td className="max-w-xs px-4 py-3">
        <p className="truncate font-semibold text-heading">{name || '—'}</p>
        <p className="truncate text-label text-fg-muted">{email}</p>
      </td>
      <td className="max-w-sm truncate px-4 py-3" title={title}>{title}</td>
      <td className="px-4 py-3"><Badge variant={STATUS_BADGE[status] ?? 'neutral'}>{labelOf(APPLICATION_STATUS_LABELS, status)}</Badge></td>
      <td className="px-4 py-3"><DeadlineBadge deadline={deadline} /></td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(updatedAt)}</td>
    </tr>
  );
}

export default function ApplicationsPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('applications', filters);

  return (
    <>
      <PageTitle title="Đơn ứng tuyển" total={tableProps.meta.total} unit="đơn" description="Chỉ xem, sinh viên tự sửa đơn của mình" />
      <ListToolbar searchLabel="Tìm theo sinh viên hoặc học bổng" selects={APPLICATION_SELECTS} {...toolbarProps} />
      <DataTable columns={APPLICATION_COLUMNS} caption="Danh sách đơn ứng tuyển" emptyText="Không có đơn nào khớp bộ lọc" setPage={setPage} {...tableProps}>
        {items.map((application) => <ApplicationRow key={application.id} application={application} />)}
      </DataTable>
    </>
  );
}
