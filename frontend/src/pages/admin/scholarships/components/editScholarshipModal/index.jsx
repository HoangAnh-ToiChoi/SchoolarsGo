import { SignalSlashIcon } from '@heroicons/react/24/outline';

import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import ModalFrame from '~/pages/admin/scholarships/components/modalFrame';
import ScholarshipModal from '~/pages/admin/scholarships/components/scholarshipModal';
import { MODAL_TITLES } from '~/pages/admin/scholarships/constants';
import { useScholarshipDetail } from '~/pages/admin/scholarships/hooks';
import { getLoadErrorText } from '~/pages/admin/scholarships/helpers';

// Chỉ mở form sau khi có bản đầy đủ: form lấy giá trị đầu một lần
export default function EditScholarshipModal({ scholarship, onClose, onSave, isSaving }) {
  const { data, error, isFetching, fetchStatus, refetch } = useScholarshipDetail(scholarship.slug || scholarship.id);
  const isSlow = useSlowLoading(!data && isFetching);
  const isOffline = !data && !error && fetchStatus === 'paused';

  if (data) return <ScholarshipModal scholarship={data} onClose={onClose} onSave={onSave} isSaving={isSaving} />;

  return (
    <ModalFrame title={MODAL_TITLES.edit} onClose={onClose}>
      {isOffline ? (
        <div className="flex flex-col items-center py-8 text-center" role="status">
          <SignalSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
          <p className="mt-2 text-ui font-medium text-heading">Đang chờ kết nối mạng để tải chi tiết học bổng.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
            Thử lại
          </Button>
        </div>
      ) : error && !isFetching ? (
        <div className="py-8 text-center text-urgent-fg" role="alert">
          <p className="text-ui font-medium">{getLoadErrorText(error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
            Thử lại
          </Button>
        </div>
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
