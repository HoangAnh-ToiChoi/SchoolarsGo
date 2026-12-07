import { DEFAULT_RANK_SOURCE, PROFILE_GAP_LABELS, RANK_SOURCE_LABEL } from '~/pages/recommend/constants';
import { formatGapList } from '~/pages/recommend/helpers/formatMatchPercent';

/** Tổng hợp dữ liệu hiển thị cho banner tóm tắt ở trang Gợi ý (R1). */
export function buildRecommendBannerProps({ readiness, profileGaps, enrichmentGaps, source = DEFAULT_RANK_SOURCE }) {
  const activeSource = source || DEFAULT_RANK_SOURCE;
  const readinessPct = readiness ? Math.round(readiness.overall * 100) : null;
  const missingCore = formatGapList(profileGaps, PROFILE_GAP_LABELS);
  const missingExtra = formatGapList(enrichmentGaps, PROFILE_GAP_LABELS);
  const sourceLabel = RANK_SOURCE_LABEL[activeSource] || RANK_SOURCE_LABEL[DEFAULT_RANK_SOURCE];

  return {
    readinessPct,
    missingCore,
    missingExtra,
    sourceLabel,
    isRulesFallback: activeSource === DEFAULT_RANK_SOURCE,
    hasMissing: Boolean(missingCore || missingExtra),
  };
}
