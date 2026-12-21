import { Link } from 'react-router-dom';
import { CheckCircleIcon } from '@heroicons/react/20/solid';

import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import SaveButton from '~/components/scholarship/saveButton';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { CONFIDENCE_LABELS } from '~/pages/recommend/constants';
import { formatMatchPercent } from '~/pages/recommend/helpers';
import {
  COUNTRY_LABELS,
  COVERAGE_LABELS,
  DEGREE_LABELS,
  getScope,
  labelOf,
  scholarshipPath,
  SCOPE_LABELS,
} from '~/utils/scholarship';

// Dòng xếp hạng gợi ý UI 2.0: vòng tròn % bên trái (viền đỏ cho hạng 1, viền mực cho các hạng sau),
// thông tin + lý do gợi ý thật ở giữa, nút Lưu & Xem chi tiết bên phải.
export default function RecommendCard({ item, rank = 2 }) {
  const { scholarship, match_score: matchScore, confidence, reasons = [] } = item;
  const { percent } = formatMatchPercent(matchScore);
  const scope = getScope(scholarship);
  const detailUrl = scholarshipPath(scholarship);
  const isTopRank = rank === 1;

  const countryLabel = labelOf(COUNTRY_LABELS, scholarship.country);
  const coverageLabel = labelOf(COVERAGE_LABELS, scholarship.coverage);
  const degreeLabel = labelOf(DEGREE_LABELS, scholarship.degree);
  const metaLine = [coverageLabel, degreeLabel, scholarship.provider].filter(Boolean).join(' · ');

  return (
    <article className="flex flex-col gap-4 rounded-tile border border-line bg-surface p-5 shadow-tile transition-[box-shadow,border-color] duration-200 hover:border-line-strong hover:shadow-tile-hover sm:flex-row sm:items-start sm:gap-5">
      <div className="flex items-center justify-between gap-3 sm:block">
        <div
          aria-label={`Độ phù hợp ${percent}%`}
          className={`flex size-16 shrink-0 flex-col items-center justify-center rounded-pill border-2 ${
            isTopRank
              ? 'border-brand-600 bg-brand-50 text-brand-600'
              : 'border-heading bg-surface text-heading'
          }`}
        >
          <span className="text-block-title font-extrabold leading-none">{percent}%</span>
          <span className="mt-0.5 text-micro font-semibold uppercase tracking-wide opacity-80">hợp</span>
        </div>

        <div className="sm:hidden">
          <SaveButton scholarshipId={scholarship.id} />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={scope === 'domestic' ? 'domestic' : 'abroad'}>{SCOPE_LABELS[scope]}</Badge>
          {countryLabel && (
            <span className="text-label font-semibold text-fg-muted">{countryLabel}</span>
          )}
          <DeadlineBadge deadline={scholarship.deadline} />
          {CONFIDENCE_LABELS[confidence] && (
            <span className="text-label text-fg-muted">{CONFIDENCE_LABELS[confidence]}</span>
          )}
        </div>

        <h2 className="mt-3 break-words text-card-title text-heading">
          <Link
            to={detailUrl}
            className="rounded-control outline-none transition-colors hover:text-brand-600 focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            {scholarship.title}
          </Link>
        </h2>
        {metaLine && <p className="mt-1 text-ui text-fg-muted">{metaLine}</p>}

        {reasons.length > 0 ? (
          <ul className="mt-3 space-y-1.5">
            {reasons.map((reason, idx) => (
              <li key={`${idx}-${reason}`} className="flex items-start gap-2 text-ui text-fg-secondary">
                <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-open-fg" aria-hidden="true" />
                <span className="min-w-0 break-words">{reason}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-ui text-fg-muted">Phù hợp tổng quan với hồ sơ học tập của bạn.</p>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line-soft pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
        <div className="hidden sm:block">
          <SaveButton scholarshipId={scholarship.id} />
        </div>
        <Button asChild variant={isTopRank ? 'default' : 'outline'} className="w-full sm:w-auto">
          <Link to={detailUrl}>Xem chi tiết</Link>
        </Button>
      </div>
    </article>
  );
}
