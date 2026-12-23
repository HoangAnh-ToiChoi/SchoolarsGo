import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AdjustmentsHorizontalIcon } from '@heroicons/react/20/solid';

import PageHeader from '~/components/common/pageHeader';
import Pagination from '~/components/common/pagination';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import ScholarshipCard from '~/components/scholarship/scholarshipCard';
import ScholarshipGrid from '~/components/scholarship/scholarshipGrid';
import ScholarshipCardSkeleton from '~/components/scholarship/scholarshipCardSkeleton';
import { Button } from '~/components/ui/button';
import { useForYou } from '~/hooks/useForYou';
import { useSavedScholarships, useScholarships } from '~/hooks/useScholarship';
import { useScholarshipFilters } from '~/hooks/useScholarshipFilters';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { PAGE_SIZE } from '~/utils/constants';
import { isQueryOffline } from '~/utils/queryStatus';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { filterOpened } from '~/store/slices/uiSlice';
import ExpiringSavedBanner from '~/pages/home/components/expiringSavedBanner';
import FilterBar from '~/pages/home/components/filterBar';
import NewScholarshipsNotice from '~/pages/home/components/newScholarshipsNotice';
import { countExpiringSaved, mergeForYou } from '~/pages/home/helpers';
import { useNewScholarships } from '~/pages/home/hooks';

// Trang Khám phá UI 2.0 (Khuôn B): tiêu đề + nút Bộ lọc, hàng chip viên thuốc nền mực,
// banner hồng nhắc học bổng đã lưu sắp hết hạn ≤ 7 ngày (dữ liệu thật) và lưới thẻ học bổng.
export default function HomePage() {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [scope, setScope] = useState('all');
  const { filters, page, activeCount, setPage } = useScholarshipFilters();

  const listFilters = { ...filters, scope: scope === 'all' ? undefined : scope };
  const { data, isLoading: isListLoading, isError, fetchStatus, refetch } = useScholarships({ ...listFilters, page, limit: PAGE_SIZE });
  // Kiểu YouTube: trang 1 của người đã đăng nhập mở đầu bằng học bổng hợp nhất (trong đúng bộ lọc đang chọn), thẻ y như thẻ thường
  const isPersonalized = isAuthenticated && page === 1;
  const forYou = useForYou(listFilters, isPersonalized);
  const isLoading = isListLoading || (isPersonalized && forYou.isLoading);
  const { data: savedItems } = useSavedScholarships();
  const isSlow = useSlowLoading(isLoading);
  const newScholarships = useNewScholarships();

  const scholarships = useMemo(
    () => (isPersonalized ? mergeForYou(forYou.data?.items, data?.items) : data?.items ?? []),
    [isPersonalized, forYou.data, data]
  );
  const today = useMemo(() => new Date(), []);
  const expiringSavedCount = useMemo(
    () => (isAuthenticated ? countExpiringSaved(savedItems, today) : 0),
    [isAuthenticated, savedItems, today]
  );

  const isOffline = isQueryOffline({ isLoading, isError, fetchStatus }, scholarships.length > 0);
  const pageTitle = filters.search ? `Kết quả cho “${filters.search}”` : 'Học bổng đang mở';
  const description = data?.meta
    ? `${data.meta.total} học bổng còn hạn`
    : 'Đang cập nhật danh sách học bổng…';

  const handleScopeChange = (next) => {
    setScope(next);
    if (page > 1) setPage(1);
  };

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="home-title">
      <PageHeader
        title={<span id="home-title">{pageTitle}</span>}
        description={description}
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => dispatch(filterOpened())}
            className="gap-2 px-4"
          >
            <AdjustmentsHorizontalIcon aria-hidden="true" />
            Bộ lọc
            {activeCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-pill bg-heading px-1.5 text-label-sm font-bold text-white">
                {activeCount}
              </span>
            )}
          </Button>
        }
      />

      <FilterBar scope={scope} onScopeChange={handleScopeChange} />
      <ExpiringSavedBanner count={expiringSavedCount} />
      <NewScholarshipsNotice count={newScholarships.count} onShow={newScholarships.showNew} />
      {isSlow && <SlowLoading />}

      {isOffline && (
        <StateNotice tone="offline" flat description="Danh sách học bổng sẽ tải lại ngay khi có mạng." onRetry={refetch} />
      )}

      {isError && (
        <StateNotice
          tone="error"
          flat
          title="Không tải được danh sách học bổng"
          description="Đã có sự cố kết nối máy chủ. Vui lòng thử lại."
          onRetry={refetch}
        />
      )}

      {!isError && !isOffline && (
        <ScholarshipGrid>
          {isLoading
            ? Array.from({ length: 6 }, (_, i) => <ScholarshipCardSkeleton key={i} />)
            : scholarships.map((s, i) => (
                <Reveal key={`${scope}-${page}-${s.id}`} index={i} className="flex">
                  <ScholarshipCard scholarship={s} />
                </Reveal>
              ))}
        </ScholarshipGrid>
      )}

      {!isLoading && !isError && !isOffline && scholarships.length === 0 && (
        <StateNotice
          tone="empty"
          flat
          title="Không tìm thấy học bổng phù hợp"
          description="Thử bỏ bớt chip lọc hoặc tìm với từ khóa rộng hơn."
        />
      )}

      {data?.meta && (
        <Pagination
          page={data.meta.page ?? page}
          totalPages={data.meta.totalPages ?? 1}
          onChange={(next) => {
            setPage(next);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
    </section>
  );
}
