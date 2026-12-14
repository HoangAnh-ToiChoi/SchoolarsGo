import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import { useRecommend } from '~/hooks/useRecommend';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import RecommendCard from '~/pages/recommend/components/recommendCard';
import RecommendSkeleton from '~/pages/recommend/components/recommendSkeleton';
import RecommendStatusCard from '~/pages/recommend/components/recommendStatusCard';
import RecommendSummaryBanner from '~/pages/recommend/components/recommendSummaryBanner';
import { DEFAULT_RANK_SOURCE, RECOMMEND_STATUS_CARD_STATES, RECOMMEND_TOP_N } from '~/pages/recommend/constants';
import { classifyRecommendState, getRecommendDescription } from '~/pages/recommend/helpers';

export default function RecommendPage() {
  const { data, isLoading, fetchStatus, error, refetch } = useRecommend(RECOMMEND_TOP_N);
  const items = data?.items ?? [];
  const source = data?.meta?.source ?? items[0]?.match_source ?? DEFAULT_RANK_SOURCE;
  const status = classifyRecommendState({ isLoading, fetchStatus, error, items });
  const isSlow = useSlowLoading(status === 'loading');

  const first = items[0];
  const description = getRecommendDescription(status, items.length);

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="recommend-title">
      <PageHeader title={<span id="recommend-title">Gợi ý cho bạn</span>} description={description} />
      {isSlow && <SlowLoading />}

      {status === 'loading' && <RecommendSkeleton />}

      {RECOMMEND_STATUS_CARD_STATES.includes(status) && (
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
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(360px,100%),1fr))] gap-4">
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
