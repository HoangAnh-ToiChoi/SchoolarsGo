import { PencilSquareIcon, StarIcon, TrashIcon } from '@heroicons/react/20/solid';
import { StarIcon as StarOutlineIcon } from '@heroicons/react/24/outline';

import DeadlineBadge from '~/components/deadlineBadge';
import ExternalLink from '~/components/externalLink';
import IconButton from '~/components/iconButton';
import { Badge } from '~/components/ui/badge';
import { COUNTRY_LABELS, COVERAGE_LABELS, labelOf } from '~/utils/scholarship';

// Thẻ học bổng trên mobile (< md): hiển thị gọn không cần cuộn ngang
export default function ScholarshipCard({ scholarship, actions }) {
  const { title, provider, coverage, country, deadline, source, source_url: sourceUrl, is_featured: isFeatured, is_active: isActive } = scholarship;
  const meta = [provider, labelOf(COVERAGE_LABELS, coverage)].filter(Boolean).join(' · ');

  return (
    <li className="space-y-3 p-4">
      <div className="min-w-0">
        <p className="break-words text-ui font-semibold text-heading">{title}</p>
        {meta && <p className="mt-0.5 truncate text-label text-fg-muted">{meta}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-label">
        <Badge variant="neutral">{labelOf(COUNTRY_LABELS, country) || '—'}</Badge>
        <DeadlineBadge deadline={deadline} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5 text-label">
        <ExternalLink url={sourceUrl}>{source || 'Nhập tay'}</ExternalLink>
        <div className="flex items-center">
          {!isActive && <Badge variant="neutral">Đã xóa</Badge>}
          {isActive && (
            <>
              <IconButton
                icon={isFeatured ? StarIcon : StarOutlineIcon}
                tone={isFeatured ? 'soon' : 'muted'}
                label={isFeatured ? `Bỏ nổi bật ${title}` : `Đặt nổi bật ${title}`}
                disabled={actions.isPending}
                onClick={() => actions.toggleFeatured(scholarship)}
              />
              <IconButton icon={PencilSquareIcon} label={`Sửa ${title}`} onClick={() => actions.openEdit(scholarship)} />
              <IconButton icon={TrashIcon} tone="danger" label={`Xóa ${title}`} disabled={actions.isPending} onClick={() => actions.askRemove(scholarship)} />
            </>
          )}
        </div>
      </div>
    </li>
  );
}
