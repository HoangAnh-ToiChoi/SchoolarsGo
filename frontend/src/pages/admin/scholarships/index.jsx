import { useState } from 'react';
import { PlusIcon } from '@heroicons/react/20/solid';

import AdminPageTitle from '~/components/admin/adminPageTitle';
import AdminTable from '~/components/admin/adminTable';
import { Button } from '~/components/ui/button';
import { useScholarships } from '~/hooks/useScholarship';
import { ADMIN_PAGE_SIZE, EMPTY_META } from '~/utils/constants';
import { isQueryOffline } from '~/utils/queryStatus';
import EditScholarshipModal from '~/pages/admin/scholarships/components/editScholarshipModal';
import ScholarshipModal from '~/pages/admin/scholarships/components/scholarshipModal';
import ScholarshipRow from '~/pages/admin/scholarships/components/scholarshipRow';
import { SCHOLARSHIP_COLUMNS, SCHOLARSHIP_SKELETON_ROWS } from '~/pages/admin/scholarships/constants';
import { useScholarshipActions } from '~/pages/admin/scholarships/hooks';

export default function AdminScholarshipsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, fetchStatus, refetch } = useScholarships({ page, limit: ADMIN_PAGE_SIZE });
  const actions = useScholarshipActions();

  const scholarships = data?.items ?? [];
  const meta = data?.meta || EMPTY_META;
  const isOffline = isQueryOffline({ isLoading, isError: Boolean(error), fetchStatus }, scholarships.length > 0);

  return (
    <div className="mx-auto max-w-app p-4 sm:p-6 lg:p-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <AdminPageTitle title="Quản lý học bổng" total={meta.total} unit="học bổng" />
        <Button type="button" onClick={actions.openCreate}>
          <PlusIcon aria-hidden="true" />
          Thêm học bổng
        </Button>
      </div>

      <AdminTable
        columns={SCHOLARSHIP_COLUMNS}
        isLoading={isLoading}
        isOffline={isOffline}
        error={error}
        errorText="Không thể tải danh sách học bổng."
        onRetry={() => refetch()}
        skeletonCount={SCHOLARSHIP_SKELETON_ROWS}
        isEmpty={scholarships.length === 0}
        emptyText="Chưa có học bổng nào"
        meta={meta}
        setPage={setPage}
      >
        {scholarships.map((s) => (
          <ScholarshipRow
            key={s.id}
            scholarship={s}
            onToggle={actions.toggle}
            isToggling={actions.isToggling}
            onEdit={actions.openEdit}
            onDelete={actions.remove}
            isDeleting={actions.isDeleting}
          />
        ))}
      </AdminTable>

      {actions.modal?.mode === 'create' && (
        <ScholarshipModal onClose={actions.closeModal} onSave={actions.save} isSaving={actions.isSaving} />
      )}
      {actions.modal?.mode === 'edit' && (
        <EditScholarshipModal
          scholarship={actions.modal.scholarship}
          onClose={actions.closeModal}
          onSave={actions.save}
          isSaving={actions.isSaving}
        />
      )}
    </div>
  );
}
