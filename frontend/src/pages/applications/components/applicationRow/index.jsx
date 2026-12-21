import { Link } from 'react-router-dom';
import { ChevronRightIcon } from '@heroicons/react/20/solid';

import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import StatusBadge from '~/components/application/statusBadge';
import { formatDate } from '~/utils/format';
import { COUNTRY_LABELS, getScope, labelOf, SCOPE_LABELS } from '~/utils/scholarship';
import { getChecklistProgress } from '~/utils/application';
import { ROUTES } from '~/utils/routes';

// Dòng đơn ứng tuyển UI 2.0: 4 cột trên md+ (Học bổng · Giấy tờ · Trạng thái · Hạn nộp), thẻ gọn trên mobile.
export default function ApplicationRow({ application }) {
  const { id, status, applied_at: appliedAt, checklist, scholarship } = application;
  const { done, total } = getChecklistProgress(checklist);
  const percent = total ? Math.round((done / total) * 100) : 0;
  const scopeLabel = SCOPE_LABELS[getScope(scholarship)];
  const countryLabel = labelOf(COUNTRY_LABELS, scholarship.country);
  const subline = [scopeLabel, countryLabel, scholarship.provider].filter(Boolean).join(' · ');

  return (
    <li>
      <Link
        to={ROUTES.applicationDetail(id)}
        className="group flex flex-col gap-3 px-4 py-4 outline-none transition-colors duration-150 hover:bg-hover focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40 sm:px-5 md:flex-row md:items-center md:gap-6"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-ui-lg font-bold text-heading transition-colors group-hover:text-brand-600">
            {scholarship.title}
          </p>
          {subline && <p className="mt-1 truncate text-label text-fg-muted">{subline}</p>}
        </div>

        <div className="w-full md:w-44 md:shrink-0">
          <div className="flex justify-between text-label">
            <span className="text-fg-muted md:hidden">Giấy tờ</span>
            <span className="font-semibold text-heading md:ml-0">
              {total ? `${done} / ${total} giấy tờ` : 'Chưa có danh sách'}
            </span>
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-track"
            role="progressbar"
            aria-label="Tiến độ chuẩn bị giấy tờ"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full rounded-pill ${percent === 100 ? 'bg-open-fg' : 'bg-heading'}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 md:w-32 md:shrink-0">
          <StatusBadge status={status} />
          <div className="md:hidden">
            {status === 'draft' ? (
              <DeadlineBadge deadline={scholarship.deadline} />
            ) : (
              appliedAt && <span className="text-label text-fg-muted">Nộp {formatDate(appliedAt)}</span>
            )}
          </div>
        </div>

        <div className="hidden items-center justify-end gap-2 md:flex md:w-36 md:shrink-0">
          {status === 'draft' ? (
            <DeadlineBadge deadline={scholarship.deadline} />
          ) : (
            <span className="text-label font-medium text-fg-muted">
              {appliedAt ? `Nộp ${formatDate(appliedAt)}` : '—'}
            </span>
          )}
          <ChevronRightIcon
            className="size-4 shrink-0 text-fg-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-600"
            aria-hidden="true"
          />
        </div>
      </Link>
    </li>
  );
}
