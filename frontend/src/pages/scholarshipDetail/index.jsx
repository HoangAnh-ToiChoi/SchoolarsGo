import { useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { DocumentMagnifyingGlassIcon, ExclamationTriangleIcon, SignalSlashIcon } from '@heroicons/react/24/solid';

import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useScholarship } from '~/hooks/useScholarship';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import ActionPanel from '~/pages/scholarshipDetail/components/actionPanel';
import CompareToggleButton from '~/pages/scholarshipDetail/components/compareToggleButton';
import DetailHeader from '~/pages/scholarshipDetail/components/detailHeader';
import DetailMessage from '~/pages/scholarshipDetail/components/detailMessage';
import DetailTabs from '~/pages/scholarshipDetail/components/detailTabs';
import DetailSkeleton from '~/pages/scholarshipDetail/components/detailSkeleton';
import EligibilityPanel from '~/pages/scholarshipDetail/components/eligibilityPanel';
import SimilarScholarships from '~/pages/scholarshipDetail/components/similarScholarships';
import { ASIDE_LABEL } from '~/pages/scholarshipDetail/constants';
import { buildSections } from '~/pages/scholarshipDetail/helpers';
import { useCreateApplicationAction, useIsDesktop, useRecordView } from '~/pages/scholarshipDetail/hooks';

// Trang chi tiết học bổng UI 2.0 (Khuôn B): đầu trang sạch, nội dung 2 cột (trái: tab chi tiết, phải sticky: hạn nộp + nút ứng tuyển + AI + điều kiện),
// học bổng tương tự cuối trang và thanh hành động dính đáy trên điện thoại (< md).
export default function ScholarshipDetailPage() {
  const { slug } = useParams();
  const { data: scholarship, isLoading, isError, error, fetchStatus, refetch } = useScholarship(slug);
  const isSlow = useSlowLoading(isLoading);
  const isDesktop = useIsDesktop();
  const sections = useMemo(() => (scholarship ? buildSections(scholarship) : []), [scholarship]);
  const { handleCreateApplication, isPending: isCreating } = useCreateApplicationAction(scholarship?.id);
  useRecordView(scholarship?.id);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (isLoading) return <DetailSkeleton notice={isSlow && <SlowLoading />} />;

  if (isError && error?.status !== 404) {
    return (
      <DetailMessage
        icon={ExclamationTriangleIcon}
        title="Không tải được học bổng"
        description={error?.message || 'Có lỗi khi kết nối máy chủ, vui lòng thử lại.'}
        onRetry={() => refetch()}
      />
    );
  }

  if (!scholarship && fetchStatus === 'paused') {
    return (
      <DetailMessage
        icon={SignalSlashIcon}
        title="Đang chờ kết nối mạng"
        description="Mất kết nối mạng nên chưa thể tải thông tin học bổng. Kết nối lại mạng rồi bấm thử lại."
        onRetry={() => refetch()}
      />
    );
  }

  if (!scholarship) {
    return (
      <DetailMessage
        icon={DocumentMagnifyingGlassIcon}
        title="Không tìm thấy học bổng"
        description="Học bổng này không tồn tại, đã hết hạn hoặc đã bị gỡ. Hãy xem các học bổng đang mở ở trang chủ."
      />
    );
  }

  return (
    <div key={scholarship.id} className="pb-20 md:pb-0">
      <Reveal>
        <DetailHeader scholarship={scholarship} />
      </Reveal>

      <Reveal index={1} className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <DetailTabs sections={sections} />
          {!isDesktop && <EligibilityPanel scholarshipId={scholarship.id} />}
        </div>

        <aside
          aria-label={isDesktop ? ASIDE_LABEL.desktop : ASIDE_LABEL.mobile}
          className="order-first flex flex-col gap-4 lg:sticky lg:top-sticky lg:order-none"
        >
          <ActionPanel scholarship={scholarship} />
          {isDesktop && <EligibilityPanel scholarshipId={scholarship.id} />}
        </aside>
      </Reveal>

      <SimilarScholarships scholarship={scholarship} />

      <div className="fixed inset-x-0 bottom-tabbar z-20 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur-sm md:hidden">
        <div className="mx-auto flex max-w-app items-center gap-2.5">
          <CompareToggleButton scholarship={scholarship} className="shrink-0" />
          <Button type="button" onClick={handleCreateApplication} disabled={isCreating} className="flex-1">
            {isCreating ? 'Đang tạo đơn…' : 'Bắt đầu ứng tuyển'}
          </Button>
        </div>
      </div>
    </div>
  );
}
