import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BellIcon, SignalSlashIcon } from '@heroicons/react/20/solid';

import SlowLoading from '~/components/common/slowLoading';
import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import { Button } from '~/components/ui/button';
import { useApplication, useDeleteApplication, useUpdateApplication } from '~/hooks/useApplication';
import { useDocuments, useUploadDocument } from '~/hooks/useProfile';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { STATUS_META } from '~/utils/application';
import { toPayload } from '~/utils/apiPayload';
import { formatDate } from '~/utils/format';
import { ROUTES } from '~/utils/routes';
import ChecklistCard from '~/pages/applicationDetail/components/checklistCard';
import DetailHeader from '~/pages/applicationDetail/components/detailHeader';
import DetailSkeleton from '~/pages/applicationDetail/components/detailSkeleton';
import NotesCard from '~/pages/applicationDetail/components/notesCard';
import StatusStepper from '~/pages/applicationDetail/components/statusStepper';
import { guessDocType, parseChecklist } from '~/pages/applicationDetail/helpers';

// Trạng thái không quay lại được nên hỏi lại trước khi đổi
const FINAL_STATUSES = ['withdrawn', 'rejected', 'accepted'];

// Chi tiết đơn ứng tuyển UI 2.0 (Khuôn C): đầu trang → stepper 5 bước → giấy tờ | cột phải hạn nộp + ghi chú riêng.
export default function ApplicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: app, isLoading, isError, fetchStatus, refetch } = useApplication(id);
  const { data: documents } = useDocuments();
  const updateApp = useUpdateApplication();
  const deleteApp = useDeleteApplication();
  const uploadDoc = useUploadDocument();
  const [uploadingIndex, setUploadingIndex] = useState(null);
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

  if (!app?.scholarship && !isError && fetchStatus === 'paused') {
    return (
      <section role="status" className="mx-auto mt-8 flex max-w-md flex-col items-center rounded-tile border border-dashed border-line bg-surface p-8 text-center shadow-tile">
        <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />
        <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
        <p className="mt-1 text-ui text-fg-muted">Chi tiết đơn ứng tuyển sẽ tải lại ngay khi có mạng.</p>
        <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
          Thử lại
        </Button>
      </section>
    );
  }

  if (isError || !app?.scholarship) {
    return (
      <section role="alert" className="mx-auto mt-8 max-w-md rounded-tile border border-line bg-surface p-8 text-center shadow-tile">
        <p className="text-block-title text-heading">Không tải được đơn ứng tuyển</p>
        <p className="mt-1 text-ui text-fg-muted">Đơn có thể đã bị xóa hoặc mạng đang chập chờn.</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="outline" asChild>
            <Link to={ROUTES.applications}>Về danh sách đơn</Link>
          </Button>
          <Button onClick={() => refetch()}>Thử lại</Button>
        </div>
      </section>
    );
  }

  const checklist = parseChecklist(app.checklist);
  const documentsUsed = Array.isArray(app.documents_used) ? app.documents_used : [];
  const deadlineText = app.scholarship.deadline ? formatDate(app.scholarship.deadline) : 'Chưa công bố';

  const saveChecklist = (nextChecklist, extra = {}) => updateApp.mutate({ id, checklist: nextChecklist, ...extra });
  const replaceItem = (index, patch) => checklist.map((item, i) => (i === index ? { ...item, ...patch } : item));

  const handleToggle = (index) => saveChecklist(replaceItem(index, { done: !checklist[index].done }));

  const handleUpload = (index, file) => {
    setUploadingIndex(index);
    uploadDoc.mutate(
      { file, type: guessDocType(checklist[index].item) },
      {
        onSuccess: (res) => {
          const docId = toPayload(res)?.id;
          if (!docId) return;
          saveChecklist(replaceItem(index, { done: true, document_id: docId }), {
            documents_used: [...new Set([...documentsUsed, docId])],
          });
        },
        onSettled: () => setUploadingIndex(null),
      },
    );
  };

  const handleDetach = (index) => {
    const docId = checklist[index].document_id;
    saveChecklist(replaceItem(index, { done: false, document_id: null }), {
      documents_used: documentsUsed.filter((used) => used !== docId),
    });
  };

  const handleStatusChange = (status) => {
    const label = STATUS_META[status]?.label ?? status;
    if (FINAL_STATUSES.includes(status) && !window.confirm(`Chuyển đơn sang "${label}"? Không thể hoàn tác.`)) return;
    updateApp.mutate({ id, status }, { onSuccess: () => toast.success(`Đã cập nhật: ${label}`) });
  };

  const handleDelete = () => {
    if (!window.confirm('Xóa đơn ứng tuyển này?')) return;
    deleteApp.mutate(id, { onSuccess: () => navigate(ROUTES.applications) });
  };

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <DetailHeader
        application={app}
        busy={updateApp.isPending || deleteApp.isPending}
        onStatusChange={handleStatusChange}
        onDelete={handleDelete}
      />
      <StatusStepper status={app.status} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ChecklistCard
          checklist={checklist}
          documentsById={documentsById}
          uploadingIndex={uploadingIndex}
          readOnly={FINAL_STATUSES.includes(app.status)}
          onToggle={handleToggle}
          onUpload={handleUpload}
          onDetach={handleDetach}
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
              <span>Nhắc lúc 7:00 mỗi sáng qua chuông thông báo trước mốc 14, 7 và 1 ngày.</span>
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
