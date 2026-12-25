import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { formatNumber } from '~/utils/format';

export default function Pagination({ meta, setPage }) {
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-ui text-fg-muted">
        Trang <span className="font-semibold text-heading">{meta.page}</span> / {meta.totalPages} · {formatNumber(meta.total)} mục
      </p>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setPage(meta.page - 1)} disabled={meta.page <= 1}>
          <ChevronLeftIcon aria-hidden="true" />
          Trước
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setPage(meta.page + 1)} disabled={meta.page >= meta.totalPages}>
          Sau
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
