import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import PageTitle from '~/components/pageTitle';
import { Badge } from '~/components/ui/badge';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import RunIngestionButton from '~/pages/ingestion/components/runIngestionButton';
import { INGESTION_COLUMNS, INGESTION_SELECTS } from '~/pages/ingestion/constants';
import { countRejected } from '~/pages/ingestion/helpers';
import { formatDateTime, formatNumber } from '~/utils/format';

const NUMBER_CLASS = 'px-4 py-3 text-right tabular-nums';

function RunRow({ run }) {
  return (
    <tr>
      <td className="whitespace-nowrap px-4 py-3 font-semibold text-heading">{run.source}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(run.started_at)}</td>
      <td className={NUMBER_CLASS}>{formatNumber(run.fetched)}</td>
      <td className={`${NUMBER_CLASS} font-semibold text-heading`}>{formatNumber(run.inserted)}</td>
      <td className={NUMBER_CLASS}>{formatNumber(run.updated)}</td>
      <td className={NUMBER_CLASS}>{formatNumber(countRejected(run.rejected))}</td>
      <td className="max-w-xs px-4 py-3">
        <Badge variant={run.error ? 'urgent' : 'open'}>{run.error ? 'Có lỗi' : 'Thành công'}</Badge>
        {run.error && <p className="mt-1 break-words text-label text-fg-muted">{run.error}</p>}
      </td>
    </tr>
  );
}

function RunCard({ run }) {
  return (
    <li className="space-y-2.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-ui font-semibold text-heading">{run.source}</p>
          <p className="text-label text-fg-muted">{formatDateTime(run.started_at)}</p>
        </div>
        <Badge variant={run.error ? 'urgent' : 'open'}>{run.error ? 'Có lỗi' : 'Thành công'}</Badge>
      </div>
      <dl className="grid grid-cols-2 gap-2 rounded-inner bg-canvas p-3 text-label">
        <div><dt className="text-fg-muted">Kéo về</dt><dd className="font-semibold tabular-nums text-heading">{formatNumber(run.fetched)}</dd></div>
        <div><dt className="text-fg-muted">Thêm mới</dt><dd className="font-semibold tabular-nums text-heading">{formatNumber(run.inserted)}</dd></div>
        <div><dt className="text-fg-muted">Cập nhật</dt><dd className="font-semibold tabular-nums text-heading">{formatNumber(run.updated)}</dd></div>
        <div><dt className="text-fg-muted">Bỏ qua</dt><dd className="font-semibold tabular-nums text-heading">{formatNumber(countRejected(run.rejected))}</dd></div>
      </dl>
      {run.error && <p className="break-words text-label text-urgent-fg">{run.error}</p>}
    </li>
  );
}

export default function IngestionPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('ingestionRuns', filters);

  return (
    <>
      <PageTitle title="Kéo học bổng" total={tableProps.meta.total} unit="lượt" description="Lịch sử hệ thống tự lấy học bổng từ web ngoài">
        <RunIngestionButton />
      </PageTitle>
      <ListToolbar selects={INGESTION_SELECTS} {...toolbarProps} />
      <DataTable
        columns={INGESTION_COLUMNS}
        caption="Lịch sử kéo học bổng"
        emptyText="Chưa có lượt kéo nào"
        setPage={setPage}
        mobileCards={items.map((run) => <RunCard key={run.id} run={run} />)}
        {...tableProps}
      >
        {items.map((run) => <RunRow key={run.id} run={run} />)}
      </DataTable>
    </>
  );
}
