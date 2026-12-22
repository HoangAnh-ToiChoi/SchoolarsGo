import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid';

const navButtonClass =
  'inline-flex h-9 items-center gap-1 rounded-pill border border-line-strong bg-surface px-3.5 text-label font-semibold text-heading transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-40';

// Chân bảng quản trị: "Trang x / y" + nút Trước / Sau. setPage là setter của useState
export default function AdminPagination({ meta, setPage }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-ui text-fg-muted">
        Trang <span className="font-semibold text-heading">{meta.page}</span> / {meta.totalPages}
        {meta.total > 0 && ` · ${meta.total} mục`}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={meta.page <= 1}
          aria-label="Trang trước"
          className={navButtonClass}
        >
          <ChevronLeftIcon className="size-4" aria-hidden="true" />
          Trước
        </button>
        <button
          type="button"
          onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
          disabled={meta.page >= meta.totalPages}
          aria-label="Trang sau"
          className={navButtonClass}
        >
          Sau
          <ChevronRightIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
