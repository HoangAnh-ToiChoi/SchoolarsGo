import { useMemo, useState } from 'react';
import { BookmarkIcon } from '@heroicons/react/20/solid';

import EmptyState from '~/components/common/emptyState';
import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import ScholarshipCard from '~/components/scholarship/scholarshipCard';
import ScholarshipCardSkeleton from '~/components/scholarship/scholarshipCardSkeleton';
import ScholarshipGrid from '~/components/scholarship/scholarshipGrid';
import { useApplications } from '~/hooks/useApplication';
import { useCompareTray } from '~/hooks/useCompareTray';
import { useSavedScholarships } from '~/hooks/useScholarship';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import CompareToggle from '~/pages/saved/components/compareToggle';
import SavedTabs from '~/pages/saved/components/savedTabs';
import { mapApplicationIds, partitionSavedScholarships } from '~/pages/saved/helpers';
import { MAX_LIMIT } from '~/utils/constants';
import { isQueryOffline } from '~/utils/queryStatus';
import { ROUTES } from '~/utils/routes';
import { scholarshipPath } from '~/utils/scholarship';

// Trang Học bổng đã lưu UI 2.0 (Khuôn C): tab Còn hạn / Đã hết hạn, bật "+ So sánh" (viền đỏ khi chọn),
// nút chân thẻ "Mở đơn →" nếu đã có đơn hoặc "Tạo đơn →" tới chi tiết học bổng.
export default function SavedPage() {
  const [tab, setTab] = useState('active');
  const { data, isLoading, isError, fetchStatus, refetch } = useSavedScholarships();
  const { data: appsPage } = useApplications({ limit: MAX_LIMIT });
  const { isCompared, toggleCompare } = useCompareTray();
  const isSlow = useSlowLoading(isLoading);

  const today = useMemo(() => new Date(), []);
  const { active, expired, expiringWeekCount, total } = useMemo(
    () => partitionSavedScholarships(data, today),
    [data, today]
  );

  const appByScholarshipId = useMemo(() => mapApplicationIds(appsPage?.items), [appsPage]);
  const isOffline = isQueryOffline({ isLoading, isError, fetchStatus }, total > 0);
  const visible = tab === 'active' ? active : expired;

  let description = `${total} học bổng đã lưu · gần hết hạn xếp trước`;
  if (isLoading) description = 'Đang cập nhật…';
  else if (expiringWeekCount > 0) description = `${total} học bổng · ${expiringWeekCount} cái hết hạn trong 7 ngày tới`;

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="saved-title">
      <PageHeader title={<span id="saved-title">Học bổng đã lưu</span>} description={description} />

      {!isLoading && !isError && !isOffline && total > 0 && (
        <SavedTabs value={tab} onChange={setTab} activeCount={active.length} expiredCount={expired.length} />
      )}

      {isSlow && <SlowLoading />}

      {isOffline && (
        <StateNotice tone="offline" description="Danh sách đã lưu sẽ tải lại khi có mạng." onRetry={refetch} />
      )}

      {isError && (
        <StateNotice tone="error" title="Không tải được danh sách đã lưu" onRetry={refetch} />
      )}

      {!isLoading && !isError && !isOffline && total === 0 && (
        <EmptyState
          icon={BookmarkIcon}
          title="Chưa lưu học bổng nào"
          description="Bấm biểu tượng lưu ở góc thẻ học bổng để đưa vào đây và nhận nhắc hạn nộp."
        />
      )}

      {!isLoading && !isError && !isOffline && total > 0 && visible.length === 0 && (
        <Reveal key={`empty-${tab}`}>
          <StateNotice
            tone="empty"
            title={tab === 'active' ? 'Không có học bổng nào còn hạn' : 'Chưa có học bổng nào hết hạn'}
          />
        </Reveal>
      )}

      {(isLoading || visible.length > 0) && !isError && !isOffline && (
        <div key={isLoading ? 'loading' : tab} className={isLoading ? undefined : 'motion-safe:animate-page-in'}>
          <ScholarshipGrid>
            {isLoading
              ? Array.from({ length: 3 }, (_, i) => <ScholarshipCardSkeleton key={i} />)
              : visible.map((s, i) => {
                  const isSelected = isCompared(s.id);
                  const existingAppId = appByScholarshipId.get(s.id);
                  return (
                    <Reveal key={`${tab}-${s.id}`} index={i} className="flex">
                      <ScholarshipCard
                        scholarship={s}
                        selected={isSelected}
                        to={existingAppId ? ROUTES.applicationDetail(existingAppId) : scholarshipPath(s)}
                        footerLabel={existingAppId ? 'Mở đơn' : 'Tạo đơn'}
                        topSlot={<CompareToggle title={s.title} selected={isSelected} onToggle={() => toggleCompare(s)} />}
                      />
                    </Reveal>
                  );
                })}
          </ScholarshipGrid>
        </div>
      )}
    </section>
  );
}
