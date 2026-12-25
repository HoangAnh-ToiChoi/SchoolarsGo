import { Link } from 'react-router-dom';
import { ArrowRightIcon, WifiIcon } from '@heroicons/react/20/solid';

import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import ScholarshipCard from '~/components/scholarship/scholarshipCard';
import ScholarshipCardSkeleton from '~/components/scholarship/scholarshipCardSkeleton';
import ScholarshipGrid from '~/components/scholarship/scholarshipGrid';
import { Button } from '~/components/ui/button';
import { useScholarships } from '~/hooks/useScholarship';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { classifyLivePreviewState } from '~/pages/landing/helpers';
import { ROUTES } from '~/utils/routes';

const PREVIEW_LIMIT = 6;

// Hiển thị tối đa 6 học bổng thật đang mở ngay trên Landing Page (đủ 4 trạng thái + chờ mạng offline)
export default function LiveScholarshipsSection({ isAuthenticated }) {
  const { data, isLoading, isError, fetchStatus, refetch } = useScholarships({
    page: 1,
    limit: PREVIEW_LIMIT,
  });
  const isSlow = useSlowLoading(isLoading);
  const items = data?.items ?? [];
  const state = classifyLivePreviewState({ isLoading, isError, fetchStatus, items });
  const explorerRoute = isAuthenticated ? ROUTES.home : ROUTES.scholarships;

  return (
    <section
      id="hoc-bong"
      aria-labelledby="live-scholarships-heading"
      className="scroll-mt-sticky border-b border-line-soft bg-surface"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <p className="text-label font-semibold uppercase tracking-wide text-brand-600">Dữ liệu cập nhật</p>
            <h2 id="live-scholarships-heading" className="mt-2 text-page-title text-heading sm:text-landing-section">
              Học bổng đang mở ngay lúc này
            </h2>
            <p className="mt-2 text-ui-lg text-fg-muted">
              {data?.meta?.total
                ? `Hiện có ${data.meta.total} học bổng còn hạn đang mở — bấm vào từng thẻ để xem điều kiện chi tiết.`
                : 'Xem nhanh các học bổng đang nhận hồ sơ trước khi tạo tài khoản.'}
            </p>
          </div>

          <Button asChild variant="outline" className="h-control shrink-0 rounded-control px-4">
            <Link to={explorerRoute}>
              Xem tất cả học bổng
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {isSlow && (
          <div className="mt-6">
            <SlowLoading />
          </div>
        )}

        <div className="mt-8">
          {state === 'loading' && (
            <div role="status" aria-label="Đang tải danh sách học bổng đang mở">
              <span className="sr-only">Đang tải học bổng đang mở…</span>
              <ScholarshipGrid>
                {Array.from({ length: PREVIEW_LIMIT }, (_, i) => (
                  <ScholarshipCardSkeleton key={i} />
                ))}
              </ScholarshipGrid>
            </div>
          )}

          {state === 'offline' && (
            <div className="rounded-tile border border-line bg-canvas p-8 text-center">
              <WifiIcon className="mx-auto size-7 text-fg-muted" aria-hidden="true" />
              <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
              <p className="mt-1 text-ui text-fg-muted">
                Danh sách học bổng sẽ tự tải lại ngay khi thiết bị có kết nối trở lại.
              </p>
            </div>
          )}

          {state === 'error' && (
            <div className="rounded-tile border border-line bg-canvas p-8 text-center">
              <p className="text-block-title text-heading">Không tải được danh sách học bổng</p>
              <p className="mt-1 text-ui text-fg-muted">Có thể máy chủ đang bận. Bạn thử tải lại hoặc mở trang danh sách đầy đủ.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button type="button" onClick={() => refetch()} className="h-control rounded-control px-4">
                  Thử lại
                </Button>
                <Button asChild variant="outline" className="h-control rounded-control px-4">
                  <Link to={explorerRoute}>Mở trang học bổng</Link>
                </Button>
              </div>
            </div>
          )}

          {state === 'empty' && (
            <div className="rounded-tile border border-dashed border-line bg-canvas p-8 text-center">
              <p className="text-block-title text-heading">Chưa có học bổng nổi bật trong đợt này</p>
              <p className="mt-1 text-ui text-fg-muted">
                Bạn vẫn có thể mở trang tìm kiếm để duyệt toàn bộ dữ liệu hoặc bật thông báo khi có học bổng mới.
              </p>
            </div>
          )}

          {state === 'data' && (
            <ScholarshipGrid>
              {items.slice(0, PREVIEW_LIMIT).map((scholarship, i) => (
                <Reveal key={scholarship.id} index={i} className="flex">
                  <ScholarshipCard scholarship={scholarship} />
                </Reveal>
              ))}
            </ScholarshipGrid>
          )}
        </div>
      </div>
    </section>
  );
}
