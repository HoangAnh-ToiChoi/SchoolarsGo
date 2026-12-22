import { useRef, useState } from 'react';
import { CheckCircleIcon, ExclamationTriangleIcon, DocumentArrowUpIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import CvSavedSummary from '~/pages/profile/components/cvSavedSummary';
import { cn } from '~/utils/cn';

export default function CvAutofillDialog({ controller }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const {
    isOpen, phase, fileName, fileError, apiError, summary,
    handleOpenChange, submitFile, cancelUpload, retry, pickAnother, close,
  } = controller;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) submitFile(file);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) submitFile(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} dismissible={phase !== 'uploading'}>
      <DialogHeader>
        <DialogTitle>Điền nhanh hồ sơ từ CV</DialogTitle>
        <DialogDescription>
          Tải lên CV (.pdf hoặc .docx, tối đa 5MB). AI đọc CV rồi cập nhật thẳng vào hồ sơ, đồng thời ghi lại lĩnh vực và kỹ năng để ưu tiên học bổng hợp với bạn.
        </DialogDescription>
      </DialogHeader>

      {phase === 'idle' && (
        <div className="mt-5 space-y-3">
          <button
            type="button"
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex w-full cursor-pointer flex-col items-center justify-center rounded-inner border-2 border-dashed p-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
              isDragging ? 'border-brand-600 bg-brand-50/50' : 'border-line bg-canvas hover:border-brand-200 hover:bg-brand-50/20'
            )}
          >
            <DocumentArrowUpIcon className="size-9 text-brand-600" aria-hidden="true" />
            <p className="mt-2 text-ui-lg font-semibold text-heading">Chọn file CV hoặc kéo thả vào đây</p>
            <p className="mt-1 text-label text-fg-muted">Hỗ trợ định dạng .pdf, .docx (tối đa 5MB)</p>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Chọn file CV để trích xuất thông tin"
          />
          {fileError && (
            <p role="alert" className="rounded-control border border-urgent-line bg-urgent-bg px-3 py-2 text-label text-urgent-fg">
              {fileError}
            </p>
          )}
        </div>
      )}

      {phase === 'uploading' && (
        <div role="status" className="mt-5 flex flex-col items-center rounded-inner border border-line bg-canvas px-6 py-10 text-center">
          <span className="size-9 animate-spin rounded-full border-2 border-line-strong border-t-brand-600" aria-hidden="true" />
          <p className="mt-3 text-ui-lg font-semibold text-heading">Đang đọc CV…</p>
          {fileName && <p className="mt-1 max-w-xs truncate text-label text-fg-muted">{fileName}</p>}
          <Button type="button" variant="outline" size="sm" onClick={cancelUpload} className="mt-4">
            Hủy
          </Button>
        </div>
      )}

      {phase === 'error' && apiError && (
        <div role="alert" className="mt-5 rounded-inner border border-urgent-line bg-urgent-bg p-5 text-center">
          <ExclamationTriangleIcon className="mx-auto size-8 text-urgent-fg" aria-hidden="true" />
          <p className="mt-2 text-ui-lg font-semibold text-urgent-fg">
            {apiError.title} {apiError.status ? `(${apiError.status})` : ''}
          </p>
          <p className="mt-1 text-ui text-fg-secondary">{apiError.message}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {apiError.canRetry && (
              <Button type="button" onClick={retry}>
                Thử lại
              </Button>
            )}
            <Button type="button" variant="outline" onClick={pickAnother}>
              Chọn file khác
            </Button>
          </div>
        </div>
      )}

      {phase === 'saved' && (
        <div className="mt-5 space-y-4">
          <p role="status" className="flex items-center gap-2 text-ui-lg font-semibold text-heading">
            <CheckCircleIcon className="size-5 text-open-fg" aria-hidden="true" />
            Đã cập nhật hồ sơ từ CV
          </p>
          <CvSavedSummary summary={summary} />
          <DialogFooter>
            <Button type="button" onClick={close}>
              Xong
            </Button>
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}
