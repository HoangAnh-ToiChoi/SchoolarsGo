import { Link } from 'react-router-dom';
import { CheckCircleIcon } from '@heroicons/react/24/solid';

import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import SaveButton from '~/components/scholarship/saveButton';
import { Badge } from '~/components/ui/badge';
import { Card } from '~/components/ui/card';
import { CONFIDENCE_LABELS } from '~/pages/recommend/constants';
import { formatMatchPercent } from '~/pages/recommend/helpers';
import { cn } from '~/utils/cn';
import { TONE_CLASS } from '~/utils/palette';
import { COUNTRY_LABELS, DEGREE_LABELS, SCOPE_LABELS, getScope, labelOf, scholarshipPath } from '~/utils/scholarship';

export default function RecommendCard({ item }) {
  const { scholarship, match_score: matchScore, confidence, reasons = [], supporting_signals: signals } = item;
  const { percent, tone } = formatMatchPercent(matchScore);
  const scope = getScope(scholarship);
  const detailUrl = scholarshipPath(scholarship);

  return (
    <Card className="flex h-full flex-col overflow-hidden transition-shadow duration-200 hover:border-brand-200 hover:shadow-tile-hover">
      <div className="flex items-start justify-between gap-2 px-5 pt-4">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <DeadlineBadge deadline={scholarship.deadline} />
          <Badge variant={scope === 'domestic' ? 'domestic' : 'abroad'}>{SCOPE_LABELS[scope]}</Badge>
          <Badge variant={tone}>Phù hợp {percent}%</Badge>
        </div>
        <SaveButton scholarshipId={scholarship.id} className="shrink-0" />
      </div>

      <div className="min-w-0 px-5 pt-3.5">
        <h2 className="text-card-title text-heading">
          <Link
            to={detailUrl}
            className="rounded-control outline-none transition-colors hover:text-brand-600 focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            {scholarship.title}
          </Link>
        </h2>
        <p className="mt-1 truncate text-ui text-fg-muted">{scholarship.provider || '—'}</p>
      </div>

      <dl className="mx-5 mt-4 grid grid-cols-3 rounded-inner border border-line-soft bg-canvas">
        <Fact label="Quốc gia" value={labelOf(COUNTRY_LABELS, scholarship.country)} />
        <Fact label="Bậc học" value={labelOf(DEGREE_LABELS, scholarship.degree)} className="border-l border-line-soft" />
        <Fact label="Tài trợ" value={scholarship.coverage} className="border-l border-line-soft" />
      </dl>

      <div className="mx-5 mt-4 space-y-2">
        <div className="flex items-center justify-between gap-2 text-label">
          <span className="font-medium text-fg-secondary">
            {CONFIDENCE_LABELS[confidence] || 'Mức độ phù hợp'}
          </span>
          {signals?.document_count > 0 && (
            <span className="text-fg-muted">{signals.document_count} tài liệu hỗ trợ</span>
          )}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-track" aria-hidden="true">
          <div
            className={cn('h-full rounded-full transition-all duration-300', TONE_CLASS[tone].dot)}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="mx-5 mt-4 flex-1 rounded-inner border border-line-soft bg-canvas p-3">
        <p className="text-label font-semibold text-heading">Lý do gợi ý</p>
        {reasons.length > 0 ? (
          <ul className="mt-2 space-y-1.5">
            {reasons.map((reason, idx) => (
              <li key={`${idx}-${reason}`} className="flex items-start gap-2 text-ui text-fg-secondary">
                <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-open-fg" aria-hidden="true" />
                <span className="min-w-0 break-words">{reason}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-label text-fg-muted">Phù hợp tổng quan với hồ sơ học tập của bạn.</p>
        )}
      </div>

      <Link
        to={detailUrl}
        className="mt-4 flex h-control items-center justify-center gap-1.5 border-t border-line-soft text-ui-lg font-semibold text-fg-secondary outline-none transition-colors duration-200 hover:bg-brand-50 hover:text-brand-600 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40"
      >
        Xem chi tiết
        <span aria-hidden="true">→</span>
      </Link>
    </Card>
  );
}

function Fact({ label, value, className }) {
  return (
    <div className={cn('min-w-0 px-3 py-2.5', className)}>
      <dt className="text-label text-fg-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-ui-lg font-semibold text-fg">{value || '—'}</dd>
    </div>
  );
}
