import { PencilSquareIcon, StarIcon, TrashIcon } from '@heroicons/react/20/solid';
import { StarIcon as StarOutlineIcon } from '@heroicons/react/24/outline';

import DeadlineBadge from '~/components/deadlineBadge';
import ExternalLink from '~/components/externalLink';
import IconButton from '~/components/iconButton';
import { Badge } from '~/components/ui/badge';
import { COUNTRY_LABELS, COVERAGE_LABELS, labelOf } from '~/utils/scholarship';

export default function ScholarshipRow({ scholarship, actions }) {
  const { title, provider, coverage, country, deadline, source, source_url: sourceUrl, is_featured: isFeatured, is_active: isActive } = scholarship;

  return (
    <tr>
      <td className="max-w-sm px-4 py-3">
        <p className="truncate font-semibold text-heading" title={title}>{title}</p>
        <p className="truncate text-label text-fg-muted">{[provider, labelOf(COVERAGE_LABELS, coverage)].filter(Boolean).join(' · ')}</p>
      </td>
      <td className="px-4 py-3">{labelOf(COUNTRY_LABELS, country) || '—'}</td>
      <td className="px-4 py-3"><DeadlineBadge deadline={deadline} /></td>
      <td className="whitespace-nowrap px-4 py-3"><ExternalLink url={sourceUrl}>{source || 'Nhập tay'}</ExternalLink></td>
      <td className="px-4 py-3">
        <div className="flex justify-end">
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
      </td>
    </tr>
  );
}
