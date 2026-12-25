import { PlusIcon } from '@heroicons/react/20/solid';

import ConfirmDialog from '~/components/confirmDialog';
import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import PageTitle from '~/components/pageTitle';
import { Button } from '~/components/ui/button';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import EditScholarshipModal from '~/pages/scholarships/components/editScholarshipModal';
import ScholarshipCard from '~/pages/scholarships/components/scholarshipCard';
import ScholarshipModal from '~/pages/scholarships/components/scholarshipModal';
import ScholarshipRow from '~/pages/scholarships/components/scholarshipRow';
import { SCHOLARSHIP_COLUMNS, SCHOLARSHIP_SELECTS } from '~/pages/scholarships/constants';
import { useScholarshipActions } from '~/pages/scholarships/hooks';

export default function ScholarshipsPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('scholarships', filters);
  const { modal, dialogProps, ...actions } = useScholarshipActions();
  const modalProps = { onClose: actions.closeModal, onSave: actions.save, isSaving: actions.isSaving };

  return (
    <>
      <PageTitle title="Học bổng" total={tableProps.meta.total} unit="học bổng">
        <Button type="button" onClick={actions.openCreate}>
          <PlusIcon aria-hidden="true" />
          Thêm học bổng
        </Button>
      </PageTitle>
      <ListToolbar searchLabel="Tìm theo tên, tổ chức, quốc gia" selects={SCHOLARSHIP_SELECTS} {...toolbarProps} />
      <DataTable
        columns={SCHOLARSHIP_COLUMNS}
        caption="Danh sách học bổng"
        emptyText="Không tìm thấy học bổng nào"
        setPage={setPage}
        mobileCards={items.map((scholarship) => <ScholarshipCard key={scholarship.id} scholarship={scholarship} actions={actions} />)}
        {...tableProps}
      >
        {items.map((scholarship) => <ScholarshipRow key={scholarship.id} scholarship={scholarship} actions={actions} />)}
      </DataTable>

      {modal?.mode === 'create' && <ScholarshipModal {...modalProps} />}
      {modal?.mode === 'edit' && <EditScholarshipModal scholarship={modal.scholarship} {...modalProps} />}
      <ConfirmDialog {...dialogProps} />
    </>
  );
}
