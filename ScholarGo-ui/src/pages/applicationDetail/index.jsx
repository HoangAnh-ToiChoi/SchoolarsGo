import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BellIcon } from '@heroicons/react/20/solid';

import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import { Button } from '~/components/ui/button';
import { useApplication, useUpdateApplication } from '~/hooks/useApplication';
import { useDocuments } from '~/hooks/useProfile';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { formatDate } from '~/utils/format';
import { isQueryOffline } from '~/utils/queryStatus';
import { ROUTES } from '~/utils/routes';
import ChecklistCard from '~/pages/applicationDetail/components/checklistCard';
import DetailHeader from '~/pages/applicationDetail/components/detailHeader';
import DetailSkeleton from '~/pages/applicationDetail/components/detailSkeleton';
import NotesCard from '~/pages/applicationDetail/components/notesCard';
import StatusStepper from '~/pages/applicationDetail/components/statusStepper';
import { FINAL_STATUSES } from '~/pages/applicationDetail/constants';
import { useApplicationStatus, useChecklistActions } from '~/pages/applicationDetail/hooks';

// Chi tiết đơn ứng tuyển UI 2.0 (Khuôn C): đầu trang → stepper 5 bước → giấy tờ | cột phải hạn nộp + ghi chú riêng.
export default function ApplicationDetailPage() {
  const { id } = useParams();
  const { data: app, isLoading, isError, fetchStatus, refetch } = useApplication(id);
  const { data: documents } = useDocuments();
  const updateApp = useUpdateApplication();
  const { changeStatus, removeApplication, isDeleting } = useApplicationStatus(id, updateApp);
  const { checklist, uploadingIndex, toggleItem, uploadItem, detachItem } = useChecklistActions(id, app, documents, updateApp);
  const isSlow = useSlowLoading(isLoading);

  const documentsById = useMemo(() => new Map((documents ?? []).map((doc) => [doc.id, doc])), [documents]);

  if (isLoading) {
    return (
      <section className="flex min-w-0 flex-col gap-5">
        {isSlow && <SlowLoading />}
        <DetailSkeleton />
      </section>
    );
  }

  if (isQueryOffline({ isLoading, isError, fetchStatus }, Boolean(app?.scholarship))) {
    return (
      <StateNotice
        tone="offline"
        description="Chi tiết đơn ứng tuyển sẽ tải lại ngay khi có mạng."
        onRetry={refetch}
        className="mx-auto mt-8 max-w-md p-8"
      />
    );
  }

  if (isError || !app?.scholarship) {
    return (
      <StateNotice
        tone="error"
        title="Không tải được đơn ứng tuyển"
        description="Đơn có thể đã bị xóa hoặc mạng đang chập chờn."
        className="mx-auto mt-8 max-w-md p-8"
      >
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="outline" asChild>
            <Link to={ROUTES.applications}>Về danh sách đơn</Link>
          </Button>
          <Button onClick={() => refetch()}>Thử lại</Button>
        </div>
      </StateNotice>
    );
  }

  const deadlineText = app.scholarship.deadline ? formatDate(app.scholarship.deadline) : 'Chưa công bố';

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <DetailHeader
        application={app}
        busy={updateApp.isPending || isDeleting}
        onStatusChange={changeStatus}
        onDelete={removeApplication}
      />
      <StatusStepper status={app.status} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ChecklistCard
          checklist={checklist}
          documentsById={documentsById}
          uploadingIndex={uploadingIndex}
          readOnly={FINAL_STATUSES.includes(app.status)}
          onToggle={toggleItem}
          onUpload={uploadItem}
          onDetach={detachItem}
        />

        <aside className="flex flex-col gap-4 lg:sticky lg:top-sticky">
          <div className="rounded-tile border border-line bg-surface p-5 shadow-tile">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-label font-semibold uppercase tracking-wide text-fg-muted">Hạn nộp</p>
                <p className="mt-0.5 text-card-title text-heading">{deadlineText}</p>
              </div>
              <DeadlineBadge deadline={app.scholarship.deadline} />
            </div>
            <p className="mt-3 flex items-start gap-2 border-t border-line-soft pt-3 text-label text-fg-muted">
              <BellIcon className="mt-0.5 size-4 shrink-0 text-fg-soft" aria-hidden="true" />
              <span>Còn 7 ngày và 1 ngày tới hạn, ScholarsGo nhắc bạn qua chuông và mail (đổi ở Cài đặt thông báo).</span>
            </p>
          </div>

          <NotesCard
            key={app.id}
            notes={app.notes}
            saving={updateApp.isPending && updateApp.variables?.notes !== undefined}
            onSave={(notes, options) => updateApp.mutate({ id, notes }, options)}
          />
        </aside>
      </div>
    </section>
  );
}
