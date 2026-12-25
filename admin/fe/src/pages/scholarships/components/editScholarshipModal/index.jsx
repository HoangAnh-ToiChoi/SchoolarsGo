import SlowLoading from '~/components/slowLoading';
import StatusPanel from '~/components/statusPanel';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import ModalFrame from '~/pages/scholarships/components/modalFrame';
import ScholarshipModal from '~/pages/scholarships/components/scholarshipModal';
import { MODAL_TITLES } from '~/pages/scholarships/constants';
import { useScholarshipDetail } from '~/pages/scholarships/hooks';

// Chỉ mở form sau khi có bản đầy đủ: form lấy giá trị đầu một lần
export default function EditScholarshipModal({ scholarship, onClose, onSave, isSaving }) {
  const { data, error, isFetching, fetchStatus, refetch } = useScholarshipDetail(scholarship.id);
  const isSlow = useSlowLoading(!data && isFetching);
  const isOffline = !data && fetchStatus === 'paused';

  if (data) return <ScholarshipModal scholarship={data} onClose={onClose} onSave={onSave} isSaving={isSaving} />;

  return (
    <ModalFrame title={MODAL_TITLES.edit} onClose={onClose}>
      {isOffline || (error && !isFetching) ? (
        <StatusPanel isOffline={isOffline} message={error?.message} onRetry={refetch} />
      ) : (
        <div className="mt-5 space-y-4" role="status" aria-label="Đang tải học bổng">
          {isSlow && <SlowLoading />}
          <Skeleton className="h-10 w-full rounded-inner" />
          <Skeleton className="h-10 w-full rounded-inner" />
          <Skeleton className="h-24 w-full rounded-inner" />
        </div>
      )}
    </ModalFrame>
  );
}
