import { Link } from 'react-router-dom';
import { ArrowTopRightOnSquareIcon, XMarkIcon } from '@heroicons/react/20/solid';

import ExternalLink from '~/components/common/externalLink';
import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { COMPARE_ROWS } from '~/pages/compare/constants';
import { getScope, scholarshipPath, SCOPE_LABELS } from '~/utils/scholarship';
import { safeUrl } from '~/utils/security';

// Bảng so sánh 2–3 học bổng theo UI 2.0: tô nền hồng nhạt (bg-brand-50 font-bold) cho ô tốt nhất mỗi hàng.
export default function CompareTable({ scholarships, bestByRow, onRemove }) {
  return (
    <div className="relative w-full max-w-full min-w-0 overflow-hidden rounded-tile border border-line bg-surface shadow-tile">
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-compare border-collapse">
          <thead>
            <tr className="border-b border-line bg-canvas">
              <th scope="col" className="w-44 px-5 py-4 text-left text-label font-semibold uppercase tracking-wide text-fg-muted">
                Tiêu chí
              </th>
              {scholarships.map((s) => {
                const scope = getScope(s);
                return (
                  <th key={s.id} scope="col" className="px-5 py-4 text-left align-top">
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant={scope === 'domestic' ? 'domestic' : 'abroad'}>{SCOPE_LABELS[scope]}</Badge>
                      <button
                        type="button"
                        onClick={() => onRemove(s.id)}
                        aria-label={`Bỏ ${s.title} khỏi so sánh`}
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-pill text-fg-muted transition-colors hover:bg-hover hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      >
                        <XMarkIcon className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <Link
                      to={scholarshipPath(s)}
                      className="mt-2.5 line-clamp-2 block text-card-title text-heading transition-colors hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                    >
                      {s.title}
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-line-soft">
            {COMPARE_ROWS.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="px-5 py-4 text-left text-ui font-semibold text-fg-secondary">
                  {row.label}
                </th>
                {scholarships.map((s, colIndex) => {
                  const isBest = bestByRow[row.key]?.has(colIndex);
                  const value = row.format ? row.format(s[row.key], s) : s[row.key];
                  return (
                    <td
                      key={s.id}
                      className={`px-5 py-4 text-ui align-top ${
                        isBest ? 'bg-brand-50 font-bold text-heading' : 'text-fg-secondary'
                      }`}
                    >
                      {row.key === 'deadline' ? (
                        <div className="flex flex-col items-start gap-1.5">
                          <span>{value}</span>
                          <DeadlineBadge deadline={s.deadline} />
                        </div>
                      ) : (
                        value ?? <span className="text-fg-muted">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}

            <tr className="border-t border-line bg-canvas/50">
              <th scope="row" className="px-5 py-4 text-left text-ui font-semibold text-fg-secondary">
                Ứng tuyển
              </th>
              {scholarships.map((s) => {
                const applyUrl = safeUrl(s.application_url);
                return (
                  <td key={s.id} className="px-5 py-4 align-top">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button asChild variant="outline" size="sm">
                        <Link to={scholarshipPath(s)}>Xem chi tiết</Link>
                      </Button>
                      {applyUrl && (
                        <Button asChild size="sm">
                          <ExternalLink href={applyUrl}>
                            Nộp đơn
                            <ArrowTopRightOnSquareIcon aria-hidden="true" />
                          </ExternalLink>
                        </Button>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
