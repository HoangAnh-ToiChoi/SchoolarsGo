import { ArrowDownTrayIcon, DocumentTextIcon, EyeIcon, TrashIcon } from '@heroicons/react/24/outline';

import { formatDate } from '~/utils/format';

// Một nhóm tài liệu theo loại (CV, SOP, bảng điểm…) kèm thao tác xem / tải / xóa
export default function DocumentGroup({ label, docs, onView, onDownload, onDelete, isDeleting }) {
  return (
    <div className="rounded-inner border border-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-ui font-semibold text-heading">{label}</h3>
        <span className="text-label text-fg-muted">{docs.length} tệp</span>
      </div>
      {docs.length > 0 ? (
        <ul className="space-y-2">
          {docs.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-canvas p-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <DocumentTextIcon className="size-5 shrink-0 text-heading" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-ui font-medium text-fg">{doc.file_name}</p>
                  <p className="text-label text-fg-muted">{formatDate(doc.created_at)}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onView(doc)}
                  aria-label={`Xem tài liệu ${doc.file_name}`}
                  className="rounded-control p-2 text-fg-muted transition-colors hover:bg-hover hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <EyeIcon className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDownload(doc)}
                  aria-label={`Tải xuống tài liệu ${doc.file_name}`}
                  className="rounded-control p-2 text-fg-muted transition-colors hover:bg-hover hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <ArrowDownTrayIcon className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(doc.id)}
                  disabled={isDeleting}
                  aria-label={`Xóa tài liệu ${doc.file_name}`}
                  className="rounded-control p-2 text-fg-muted transition-colors hover:bg-urgent-bg hover:text-urgent-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50"
                >
                  <TrashIcon className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-label italic text-fg-muted">Chưa có tài liệu nào trong mục này</p>
      )}
    </div>
  );
}
