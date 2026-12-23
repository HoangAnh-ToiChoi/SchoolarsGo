import { useState } from 'react';

import FilterChip from '~/components/common/filterChip';
import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import FeaturedNewsCard from '~/pages/news/components/featuredNewsCard';
import NewsCard from '~/pages/news/components/newsCard';
import NewsSkeleton from '~/pages/news/components/newsSkeleton';
import { NEWS_CATEGORIES, NEWS_SOURCES_NOTE } from '~/pages/news/constants';
import { splitFeaturedNews } from '~/pages/news/helpers';
import { useNews } from '~/pages/news/hooks';
import { isQueryOffline } from '~/utils/queryStatus';

// Trang Tin tức du học & học bổng UI 2.0 (Khuôn B): chip lọc nền mực, 1 bài nổi bật lớn + lưới bài viết,
// đủ 5 trạng thái (loading, offline, error, empty, data).
export default function NewsPage() {
  const [activeCategory, setActiveCategory] = useState('Tất cả');
  const { data, isLoading, isError, fetchStatus, refetch } = useNews({ limit: 40 });
  const isSlow = useSlowLoading(isLoading);

  const allNews = data ?? [];
  const filtered = activeCategory === 'Tất cả'
    ? allNews
    : allNews.filter((item) => item.category === activeCategory);
  const { featured, rest } = splitFeaturedNews(filtered);
  const isOffline = isQueryOffline({ isLoading, isError, fetchStatus }, allNews.length > 0);

  return (
    <section className="flex min-w-0 flex-col gap-6" aria-labelledby="news-title">
      <PageHeader
        title={<span id="news-title">Tin tức du học &amp; học bổng</span>}
        description="Tổng hợp tin tức mới nhất về học bổng, du học, visa và giáo dục quốc tế từ các nguồn uy tín."
      />

      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" role="group" aria-label="Lọc danh mục tin tức">
        {NEWS_CATEGORIES.map((category) => (
          <FilterChip key={category} active={activeCategory === category} onClick={() => setActiveCategory(category)}>
            {category}
          </FilterChip>
        ))}
        {!isLoading && !isError && !isOffline && (
          <span className="ml-auto shrink-0 text-ui text-fg-muted">{filtered.length} bài viết</span>
        )}
      </div>

      {isSlow && <SlowLoading />}

      {isLoading && <NewsSkeleton />}

      {isOffline && (
        <StateNotice tone="offline" flat description="Tin tức sẽ tự động tải lại khi có mạng." onRetry={refetch} />
      )}

      {isError && (
        <StateNotice
          tone="error"
          flat
          title="Không tải được tin tức"
          description="Đã có sự cố khi tải tin tức mới nhất. Vui lòng thử lại."
          onRetry={refetch}
        />
      )}

      {!isLoading && !isError && !isOffline && filtered.length === 0 && (
        <StateNotice
          tone="empty"
          flat
          title="Chưa có bài viết trong mục này"
          description="Thử chọn danh mục khác hoặc quay lại sau."
        />
      )}

      {!isLoading && !isError && !isOffline && featured && (
        <>
          <Reveal key={`featured-${activeCategory}-${featured.id}`} index={0}>
            <FeaturedNewsCard item={featured} />
          </Reveal>
          {rest.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-5">
              {rest.map((item, i) => (
                <Reveal key={`${activeCategory}-${item.id}`} index={i + 1} className="flex">
                  <NewsCard item={item} />
                </Reveal>
              ))}
            </div>
          )}
          <p className="pt-2 text-center text-label text-fg-muted">{NEWS_SOURCES_NOTE}</p>
        </>
      )}
    </section>
  );
}
