import { useRef, useState } from 'react';
import { ExclamationTriangleIcon, DocumentArrowUpIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import CvReviewTable from '~/pages/profile/components/cvReviewTable';
import { cn } from '~/utils/cn';

export default function CvAutofillDialog({ controller }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const {
    isOpen, phase, fileName, fileError, apiError, rows, validationErrors, isSaving,
    handleOpenChange, submitFile, cancelUpload, retry, pickAnother, toggleRow, updateRowValue, saveSelected, close,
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

  const checkedCount = rows.filter((r) => r.checked).length;

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} dismissible={!isSaving}>
      <DialogHeader>
        <DialogTitle>Điền nhanh hồ sơ từ CV</DialogTitle>
        <DialogDescription>
          Tải lên CV (.pdf hoặc .docx, tối đa 5MB). Hệ thống chỉ điền bản nháp để bạn kiểm tra, không tự lưu trước khi xác nhận.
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

      {phase === 'review' && (
        <div className="mt-5 space-y-3">
          <CvReviewTable
            rows={rows}
            errors={validationErrors}
            onToggle={toggleRow}
            onChange={updateRowValue}
          />
          {validationErrors._form && (
            <p role="alert" className="rounded-control border border-urgent-line bg-urgent-bg px-3 py-2 text-label font-medium text-urgent-fg">
              {validationErrors._form}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={isSaving}>
              Đóng
            </Button>
            <Button type="button" onClick={saveSelected} disabled={isSaving || checkedCount === 0}>
              {isSaving ? 'Đang lưu…' : `Lưu ${checkedCount} mục đã chọn`}
            </Button>
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}
