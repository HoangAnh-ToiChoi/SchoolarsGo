import { Link } from 'react-router-dom';

import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useProfile } from '~/hooks/useProfile';
import { useRecommend } from '~/hooks/useRecommend';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { ROUTES } from '~/utils/routes';
import RecommendCard from '~/pages/recommend/components/recommendCard';
import RecommendSkeleton from '~/pages/recommend/components/recommendSkeleton';
import RecommendStatusCard from '~/pages/recommend/components/recommendStatusCard';
import RecommendSummaryBanner from '~/pages/recommend/components/recommendSummaryBanner';
import { DEFAULT_RANK_SOURCE, RECOMMEND_STATUS_CARD_STATES, RECOMMEND_TOP_N } from '~/pages/recommend/constants';
import { classifyRecommendState, formatProfileSummary, getRecommendDescription } from '~/pages/recommend/helpers';

export default function RecommendPage() {
  const { data: profile } = useProfile();
  const { data, isLoading, fetchStatus, error, refetch } = useRecommend(RECOMMEND_TOP_N);
  const items = data?.items ?? [];
  const source = data?.meta?.source ?? items[0]?.match_source ?? DEFAULT_RANK_SOURCE;
  const status = classifyRecommendState({ isLoading, fetchStatus, error, items });
  const isSlow = useSlowLoading(status === 'loading');

  const first = items[0];
  const profileSummary = formatProfileSummary(profile);
  const description = profileSummary || getRecommendDescription(status, items.length);

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="recommend-title">
      <PageHeader
        title={<span id="recommend-title">Gợi ý cho bạn</span>}
        description={description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to={ROUTES.profile}>Cập nhật hồ sơ</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to={ROUTES.chat}>Hỏi AI giải thích</Link>
            </Button>
          </div>
        }
      />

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
          <div className="flex flex-col gap-4">
            {items.map((item, index) => (
              <Reveal key={item.scholarship.id} index={index}>
                <RecommendCard item={item} rank={index + 1} />
              </Reveal>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
