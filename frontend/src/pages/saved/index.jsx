import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { BookmarkIcon, CheckIcon, PlusIcon, SignalSlashIcon } from '@heroicons/react/20/solid';

import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import ScholarshipCard from '~/components/scholarship/scholarshipCard';
import ScholarshipCardSkeleton from '~/components/scholarship/scholarshipCardSkeleton';
import ScholarshipGrid from '~/components/scholarship/scholarshipGrid';
import { Button } from '~/components/ui/button';
import { useApplications } from '~/hooks/useApplication';
import { useSavedScholarships } from '~/hooks/useScholarship';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { partitionSavedScholarships } from '~/pages/saved/helpers';
import { compareToggled, MAX_COMPARE, selectCompareItems } from '~/store/slices/comparisonSlice';
import { MAX_LIMIT } from '~/utils/constants';
import { ROUTES } from '~/utils/routes';
import { scholarshipPath } from '~/utils/scholarship';

// Trang Học bổng đã lưu UI 2.0 (Khuôn C): tab Còn hạn / Đã hết hạn, bật "+ So sánh" (viền đỏ khi chọn),
// nút chân thẻ "Mở đơn →" nếu đã có đơn hoặc "Tạo đơn →" tới chi tiết học bổng.
export default function SavedPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState('active');
  const { data, isLoading, isError, fetchStatus, refetch } = useSavedScholarships();
  const { data: appsPage } = useApplications({ limit: MAX_LIMIT });
  const compareItems = useSelector(selectCompareItems);
  const isSlow = useSlowLoading(isLoading);

  const today = useMemo(() => new Date(), []);
  const { active, expired, expiringWeekCount, total } = useMemo(
    () => partitionSavedScholarships(data, today),
    [data, today]
  );

  const appByScholarshipId = useMemo(() => {
    const map = new Map();
    for (const app of appsPage?.items ?? []) {
      const sid = app.scholarship?.id ?? app.scholarship_id;
      if (sid && !map.has(sid)) map.set(sid, app.id);
    }
    return map;
  }, [appsPage]);

  const comparedIds = useMemo(() => new Set(compareItems.map((item) => item.id)), [compareItems]);
  const isOffline = !isLoading && !isError && fetchStatus === 'paused' && total === 0;
  const visible = tab === 'active' ? active : expired;

  const handleToggleCompare = (scholarship) => {
    const selected = comparedIds.has(scholarship.id);
    if (!selected && compareItems.length >= MAX_COMPARE) {
      toast.error(`Chỉ so sánh tối đa ${MAX_COMPARE} học bổng cùng lúc.`);
      return;
    }
    dispatch(compareToggled(scholarship));
  };

  let description = `${total} học bổng đã lưu · gần hết hạn xếp trước`;
  if (isLoading) description = 'Đang cập nhật…';
  else if (expiringWeekCount > 0) description = `${total} học bổng · ${expiringWeekCount} cái hết hạn trong 7 ngày tới`;

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="saved-title">
      <PageHeader title={<span id="saved-title">Học bổng đã lưu</span>} description={description} />

      {!isLoading && !isError && !isOffline && total > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc hạn học bổng đã lưu">
          {[
            { id: 'active', label: `Còn hạn (${active.length})` },
            { id: 'expired', label: `Đã hết hạn (${expired.length})` },
          ].map((item) => {
            const isSelected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setTab(item.id)}
                className={`inline-flex h-control items-center rounded-pill border px-4 text-chip font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-chip sm:px-3.5 ${
                  isSelected
                    ? 'border-heading bg-heading text-white'
                    : 'border-line bg-surface text-heading hover:border-line-strong'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {isSlow && <SlowLoading />}

      {isOffline && (
        <div role="status" className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
          <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />
          <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
          <p className="mt-1 text-ui text-fg-muted">Danh sách đã lưu sẽ tải lại khi có mạng.</p>
          <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
            Thử lại
          </Button>
        </div>
      )}

      {isError && (
        <div role="alert" className="rounded-tile border border-line bg-surface p-10 text-center shadow-tile">
          <p className="text-block-title text-heading">Không tải được danh sách đã lưu</p>
          <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
            Thử lại
          </Button>
        </div>
      )}

      {!isLoading && !isError && !isOffline && total === 0 && (
        <Reveal>
          <div className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface px-6 py-12 text-center shadow-tile">
            <span className="flex size-12 items-center justify-center rounded-pill bg-brand-50 text-brand-600">
              <BookmarkIcon className="size-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-block-title text-heading">Chưa lưu học bổng nào</p>
            <p className="mt-1 max-w-sm text-ui text-fg-muted">
              Bấm biểu tượng lưu ở góc thẻ học bổng để đưa vào đây và nhận nhắc hạn nộp.
            </p>
            <Button asChild className="mt-5">
              <Link to={ROUTES.home}>Tìm học bổng</Link>
            </Button>
          </div>
        </Reveal>
      )}

      {!isLoading && !isError && !isOffline && total > 0 && visible.length === 0 && (
        <Reveal key={`empty-${tab}`}>
          <div className="rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
            <p className="text-block-title text-heading">
              {tab === 'active' ? 'Không có học bổng nào còn hạn' : 'Chưa có học bổng nào hết hạn'}
            </p>
          </div>
        </Reveal>
      )}

      {(isLoading || visible.length > 0) && !isError && !isOffline && (
        <div key={isLoading ? 'loading' : tab} className={isLoading ? undefined : 'motion-safe:animate-page-in'}>
          <ScholarshipGrid>
            {isLoading
              ? Array.from({ length: 3 }, (_, i) => <ScholarshipCardSkeleton key={i} />)
              : visible.map((s, i) => {
                  const isSelected = comparedIds.has(s.id);
                  const existingAppId = appByScholarshipId.get(s.id);
                  return (
                    <Reveal key={`${tab}-${s.id}`} index={i} className="flex">
                      <ScholarshipCard
                        scholarship={s}
                        selected={isSelected}
                        to={existingAppId ? ROUTES.applicationDetail(existingAppId) : scholarshipPath(s)}
                        footerLabel={existingAppId ? 'Mở đơn' : 'Tạo đơn'}
                        topSlot={
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={isSelected ? `Bỏ ${s.title} khỏi so sánh` : `So sánh ${s.title}`}
                            onClick={() => handleToggleCompare(s)}
                            className={`inline-flex h-9 items-center gap-1 rounded-pill border px-2.5 text-label font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
                              isSelected
                                ? 'border-brand-600 bg-brand-50 text-brand-600'
                                : 'border-line bg-surface text-heading hover:border-line-strong'
                            }`}
                          >
                            {isSelected ? <CheckIcon className="size-3.5" aria-hidden="true" /> : <PlusIcon className="size-3.5" aria-hidden="true" />}
                            <span>So sánh</span>
                          </button>
                        }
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
