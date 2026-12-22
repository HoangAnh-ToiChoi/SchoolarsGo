import { PencilSquareIcon, StarIcon, TrashIcon } from '@heroicons/react/20/solid';
import { StarIcon as StarOutlineIcon } from '@heroicons/react/24/outline';

import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import { COVERAGE_LABELS } from '~/utils/scholarship';

export default function ScholarshipRow({ scholarship: s, onToggle, isToggling, onEdit, onDelete, isDeleting }) {
  const coverageLabel = COVERAGE_LABELS[s.coverage];

  return (
    <tr className="transition-colors hover:bg-hover/70">
      <td className="max-w-xs px-4 py-4">
        <p className="truncate font-semibold text-heading">{s.title}</p>
        <p className="mt-0.5 truncate text-label text-fg-muted">
          {[s.provider, coverageLabel].filter(Boolean).join(' · ')}
        </p>
      </td>
      <td className="px-4 py-4 text-fg-secondary">{s.country || '—'}</td>
      <td className="px-4 py-4">
        {s.deadline ? <DeadlineBadge deadline={s.deadline} /> : <span className="text-label text-fg-muted">Chưa công bố</span>}
      </td>
      <td className="px-4 py-4">
        <button
          type="button"
          onClick={() => onToggle(s)}
          disabled={isToggling}
          title={s.is_featured ? 'Bỏ nổi bật' : 'Đặt nổi bật'}
          aria-label={s.is_featured ? `Bỏ nổi bật ${s.title}` : `Đặt nổi bật ${s.title}`}
          className={`rounded-control p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-40 ${
            s.is_featured ? 'text-soon-fg hover:bg-soon-bg' : 'text-fg-muted hover:bg-hover hover:text-heading'
          }`}
        >
          {s.is_featured ? <StarIcon className="size-4" aria-hidden="true" /> : <StarOutlineIcon className="size-4" aria-hidden="true" />}
        </button>
      </td>
      <td className="px-4 py-4">
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => onEdit(s)}
            title="Chỉnh sửa"
            aria-label={`Chỉnh sửa ${s.title}`}
            className="rounded-control p-2 text-heading transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <PencilSquareIcon className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(s)}
            disabled={isDeleting}
            title="Xóa"
            aria-label={`Xóa ${s.title}`}
            className="rounded-control p-2 text-urgent-fg transition-colors hover:bg-urgent-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-40"
          >
            <TrashIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}
