import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import { useRecommend } from '~/hooks/useRecommend';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import RecommendCard from '~/pages/recommend/components/recommendCard';
import RecommendSkeleton from '~/pages/recommend/components/recommendSkeleton';
import RecommendStatusCard from '~/pages/recommend/components/recommendStatusCard';
import RecommendSummaryBanner from '~/pages/recommend/components/recommendSummaryBanner';
import { RECOMMEND_TOP_N } from '~/pages/recommend/constants';
import { classifyRecommendState } from '~/pages/recommend/helpers';

export default function RecommendPage() {
  const { data, isLoading, error, refetch } = useRecommend(RECOMMEND_TOP_N);
  const items = data?.items ?? [];
  const source = data?.meta?.source ?? items[0]?.match_source ?? 'rules';
  const status = classifyRecommendState({ isLoading, error, items });
  const isSlow = useSlowLoading(status === 'loading');

  const first = items[0];
  const description = status === 'loading'
    ? 'Đang phân tích hồ sơ và tìm học bổng phù hợp…'
    : status === 'data'
      ? `Tìm thấy ${items.length} học bổng phù hợp với hồ sơ của bạn`
      : 'Gợi ý học bổng dựa trên điều kiện và mục tiêu du học của bạn';

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="recommend-title">
      <PageHeader title={<span id="recommend-title">Gợi ý cho bạn</span>} description={description} />
      {isSlow && <SlowLoading />}

      {status === 'loading' && <RecommendSkeleton />}

      {(status === 'incomplete_profile' || status === 'error' || status === 'empty') && (
        <RecommendStatusCard status={status} error={error} onRetry={() => refetch()} />
      )}

      {status === 'data' && (
        <>
          <RecommendSummaryBanner
            readiness={first?.profile_readiness}
            profileGaps={first?.profile_gaps}
            enrichmentGaps={first?.profile_enrichment_gaps}
            source={source}
          />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {items.map((item, index) => (
              <Reveal key={item.scholarship.id} index={index} className="flex min-w-0">
                <RecommendCard item={item} />
              </Reveal>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
