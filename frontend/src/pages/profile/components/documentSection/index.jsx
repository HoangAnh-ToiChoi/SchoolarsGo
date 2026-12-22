import { CloudArrowUpIcon, DocumentTextIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import { Skeleton } from '~/components/ui/skeleton';
import { useDocuments, useUploadDocument } from '~/hooks/useProfile';
import DocumentGroup from '~/pages/profile/components/documentGroup';
import LoadNotice from '~/pages/profile/components/loadNotice';
import { autoClassifyDocument, validateDocumentFile } from '~/pages/profile/helpers';
import { useDocumentActions, useFilePicker } from '~/pages/profile/hooks';
import { cn } from '~/utils/cn';
import { DOCUMENT_TYPES } from '~/utils/constants';
import { isQueryOffline } from '~/utils/queryStatus';

export default function DocumentSection() {
  const { data: documents, isLoading, isError, fetchStatus, refetch } = useDocuments();
  const uploadDoc = useUploadDocument();
  const { viewDocument, downloadDocument, removeDocument, isDeleting } = useDocumentActions();

  const handleUpload = (file) => {
    const { valid, error } = validateDocumentFile(file);
    if (!valid) {
      toast.error(error);
      return;
    }
    const type = autoClassifyDocument(file);
    uploadDoc.mutate({ file, type });
  };

  const { inputRef, isDragging, dropZoneProps, handleFileChange } = useFilePicker(handleUpload);

  const docList = documents ?? [];
  const isOffline = isQueryOffline({ isLoading, isError, fetchStatus }, Boolean(documents));

  return (
    <section className="space-y-6 rounded-tile border border-line bg-surface p-6 shadow-tile sm:p-8">
      <h2 className="border-b border-line-soft pb-3 text-card-title text-heading">
        Tài liệu của tôi
      </h2>

      {/* Vùng tải tệp Drag & Drop dùng button thật để hỗ trợ bàn phím */}
      <button
        type="button"
        disabled={uploadDoc.isPending}
        {...dropZoneProps}
        className={cn(
          'flex w-full cursor-pointer flex-col items-center justify-center rounded-inner border-2 border-dashed p-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60',
          isDragging ? 'border-brand-600 bg-brand-50/50' : 'border-line bg-canvas hover:border-line-strong hover:bg-hover'
        )}
      >
        <CloudArrowUpIcon className="size-8 text-heading" aria-hidden="true" />
        <p className="mt-2 text-ui font-semibold text-heading">
          {uploadDoc.isPending ? 'Đang tải tệp lên…' : 'Kéo thả file hoặc bấm để chọn'}
        </p>
        <p className="mt-1 text-label text-fg-muted">Hỗ trợ .pdf, .doc, .docx, .txt (tối đa 10MB)</p>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt"
        onChange={handleFileChange}
        disabled={uploadDoc.isPending}
        className="sr-only"
        aria-label="Tải lên tài liệu mới"
      />

      {isLoading ? (
        <div role="status" className="space-y-3 pt-2">
          <span className="sr-only">Đang tải danh sách tài liệu</span>
          <Skeleton className="h-14 w-full rounded-inner" />
          <Skeleton className="h-14 w-full rounded-inner" />
        </div>
      ) : isOffline || isError ? (
        <LoadNotice isOffline={isOffline} errorText="Không tải được danh sách tài liệu." onRetry={refetch} />
      ) : docList.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-inner border border-dashed border-line p-8 text-center">
          <DocumentTextIcon className="size-8 text-fg-muted" aria-hidden="true" />
          <p className="mt-2 text-ui font-semibold text-heading">Chưa tải lên tài liệu nào</p>
          <p className="mt-1 text-label text-fg-muted">Tải lên CV, SOP, bảng điểm để chuẩn bị hồ sơ ứng tuyển của bạn.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {DOCUMENT_TYPES.map((docType) => (
            <DocumentGroup
              key={docType.value}
              label={docType.label}
              docs={docList.filter((d) => d.type === docType.value)}
              onView={viewDocument}
              onDownload={downloadDocument}
              onDelete={removeDocument}
              isDeleting={isDeleting}
            />
          ))}
        </div>
      )}
    </section>
  );
}
