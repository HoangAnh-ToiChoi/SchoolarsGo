import { Link } from 'react-router-dom';
import { InformationCircleIcon } from '@heroicons/react/24/solid';

import { Badge } from '~/components/ui/badge';
import { Card } from '~/components/ui/card';
import { RANK_SOURCE_FALLBACK_NOTE } from '~/pages/recommend/constants';
import { buildRecommendBannerProps } from '~/pages/recommend/helpers';
import { ROUTES } from '~/utils/routes';

// Tóm tắt độ sẵn sàng hồ sơ, các trường còn thiếu và nguồn xếp hạng (AI hoặc dự phòng theo luật)
export default function RecommendSummaryBanner({ readiness, profileGaps, enrichmentGaps, source }) {
  const { readinessPct, missingCore, missingExtra, sourceLabel, isRulesFallback, hasMissing } = buildRecommendBannerProps({
    readiness,
    profileGaps,
    enrichmentGaps,
    source,
  });

  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant={isRulesFallback ? 'neutral' : 'brand'}>{sourceLabel}</Badge>
          {readinessPct !== null && (
            <span className="text-ui font-medium text-fg-secondary">
              Độ sẵn sàng hồ sơ: <strong className="text-heading">{readinessPct}%</strong>
            </span>
          )}
        </div>
        {hasMissing && (
          <Link
            to={ROUTES.profile}
            className="text-label font-semibold text-brand-600 outline-none hover:text-brand-700 hover:underline focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Bổ sung hồ sơ →
          </Link>
        )}
      </div>

      {isRulesFallback && (
        <p className="flex items-start gap-2 rounded-inner border border-line bg-canvas px-3 py-2 text-label text-fg-muted">
          <InformationCircleIcon className="mt-0.5 size-4 shrink-0 text-fg-soft" aria-hidden="true" />
          <span>{RANK_SOURCE_FALLBACK_NOTE}</span>
        </p>
      )}

      {missingCore && (
        <p className="rounded-inner border border-soon-line bg-soon-bg px-3 py-2 text-label text-soon-fg">
          Bổ sung <strong>{missingCore}</strong> để điểm gợi ý chính xác hơn.
        </p>
      )}

      {missingExtra && (
        <p className="text-label text-fg-muted">
          Có thể thêm <strong>{missingExtra}</strong> để tăng độ khớp ngữ nghĩa.
        </p>
      )}
    </Card>
  );
}
