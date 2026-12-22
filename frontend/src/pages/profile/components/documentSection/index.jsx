import { useRef, useState } from 'react';
import {
  CloudArrowUpIcon,
  DocumentTextIcon,
  ExclamationCircleIcon,
  SignalSlashIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { useDocuments, useUploadDocument, useDeleteDocument } from '~/hooks/useProfile';
import DocumentGroup from '~/pages/profile/components/documentGroup';
import { autoClassifyDocument, validateDocumentFile } from '~/pages/profile/helpers';
import { cn } from '~/utils/cn';
import { DOCUMENT_TYPES } from '~/utils/constants';
import { safeUrl } from '~/utils/security';

export default function DocumentSection() {
  const { data: documents, isLoading, isError, fetchStatus, refetch } = useDocuments();
  const uploadDoc = useUploadDocument();
  const deleteDoc = useDeleteDocument();
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  const handleUpload = (file) => {
    if (!file) return;

    const { valid, error } = validateDocumentFile(file);
    if (!valid) {
      toast.error(error);
      return;
    }
    const type = autoClassifyDocument(file);
    uploadDoc.mutate({ file, type });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleUpload(file);
  };

  // Link tệp đi qua safeUrl: không mở / tải khi không phải http, https (dữ liệu từ server nhưng vẫn phòng thủ)
  const getSafeFileUrl = (doc) => {
    const raw = doc.url || doc.file_url;
    if (!raw) {
      toast.error('Tệp này chưa có đường dẫn tải');
      return undefined;
    }
    const url = safeUrl(raw);
    if (!url) toast.error('Không mở được tệp: đường dẫn không hợp lệ');
    return url;
  };

  const handleView = (doc) => {
    const url = getSafeFileUrl(doc);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownload = (doc) => {
    const url = getSafeFileUrl(doc);
    if (!url) return;

    const link = document.createElement('a');
    link.href = url;
    link.download = doc.file_name || 'document';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const docList = documents ?? [];
  const isOffline = !isLoading && !isError && fetchStatus === 'paused' && !documents;

  return (
    <section className="space-y-6 rounded-tile border border-line bg-surface p-6 shadow-tile sm:p-8">
      <h2 className="border-b border-line-soft pb-3 text-card-title text-heading">
        Tài liệu của tôi
      </h2>

      {/* Vùng tải tệp Drag & Drop dùng button thật để hỗ trợ bàn phím */}
      <button
        type="button"
        disabled={uploadDoc.isPending}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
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
      ) : isOffline ? (
        <Card role="status" className="flex flex-col items-center p-6 text-center">
          <SignalSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
          <p className="mt-2 text-ui font-semibold text-heading">Đang chờ kết nối mạng.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="mt-3">Thử lại</Button>
        </Card>
      ) : isError ? (
        <Card role="alert" className="flex flex-col items-center p-6 text-center">
          <ExclamationCircleIcon className="size-8 text-urgent-fg" aria-hidden="true" />
          <p className="mt-2 text-ui font-semibold text-heading">Không tải được danh sách tài liệu.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="mt-3">Thử lại</Button>
        </Card>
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
              onView={handleView}
              onDownload={handleDownload}
              onDelete={(id) => deleteDoc.mutate(id)}
              isDeleting={deleteDoc.isPending}
            />
          ))}
        </div>
      )}
    </section>
  );
}
