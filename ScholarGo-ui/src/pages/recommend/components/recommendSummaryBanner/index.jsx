import { Link } from 'react-router-dom';
import { InformationCircleIcon } from '@heroicons/react/20/solid';

import { Badge } from '~/components/ui/badge';
import { RANK_SOURCE_FALLBACK_NOTE } from '~/pages/recommend/constants';
import { buildRecommendBannerProps } from '~/pages/recommend/helpers';
import { ROUTES } from '~/utils/routes';

// Thẻ tiến độ hoàn thiện hồ sơ trên trang Gợi ý UI 2.0 + thông báo nguồn xếp hạng (AI hoặc dự phòng theo luật).
export default function RecommendSummaryBanner({ readiness, profileGaps, enrichmentGaps, source }) {
  const { readinessPct, missingCore, missingExtra, sourceLabel, isRulesFallback, hasMissing } = buildRecommendBannerProps({
    readiness,
    profileGaps,
    enrichmentGaps,
    source,
  });

  return (
    <section className="flex flex-col gap-3 rounded-tile border border-line bg-surface p-5 shadow-tile">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          {readinessPct !== null && (
            <p className="text-block-title text-heading">
              Hồ sơ hoàn thành <span className="text-brand-600">{readinessPct}%</span>
            </p>
          )}
          <Badge variant="neutral">{sourceLabel}</Badge>
        </div>

        {hasMissing && (
          <Link
            to={ROUTES.profile}
            className="text-ui font-semibold text-brand-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Bổ sung hồ sơ →
          </Link>
        )}
      </div>

      {readinessPct !== null && (
        <div
          className="h-2 w-full overflow-hidden rounded-pill bg-track"
          role="progressbar"
          aria-valuenow={readinessPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Mức hoàn thành hồ sơ"
        >
          <div className="h-full rounded-pill bg-heading transition-[width] duration-300" style={{ width: `${readinessPct}%` }} />
        </div>
      )}

      {missingCore && (
        <p className="text-ui text-fg-secondary">
          Thêm <strong className="font-semibold text-heading">{missingCore}</strong> để gợi ý chính xác hơn.
        </p>
      )}

      {!missingCore && missingExtra && (
        <p className="text-label text-fg-muted">
          Có thể thêm <strong className="font-semibold text-heading">{missingExtra}</strong> để tăng độ khớp ngữ nghĩa.
        </p>
      )}

      {isRulesFallback && (
        <p className="flex items-start gap-2 rounded-inner border border-line bg-canvas px-3.5 py-2.5 text-label text-fg-muted">
          <InformationCircleIcon className="mt-0.5 size-4 shrink-0 text-fg-soft" aria-hidden="true" />
          <span>{RANK_SOURCE_FALLBACK_NOTE}</span>
        </p>
      )}
    </section>
  );
}
