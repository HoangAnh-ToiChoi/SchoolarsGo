import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { BookmarkIcon } from '@heroicons/react/24/solid';
import { BookmarkIcon as BookmarkOutlineIcon } from '@heroicons/react/24/outline';

import { Button } from '~/components/ui/button';
import { useSavedScholarships, useToggleSaveScholarship } from '~/hooks/useScholarship';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { cn } from '~/utils/cn';

// Nút lưu/bỏ lưu học bổng. Chưa đăng nhập thì nhắc đăng nhập.
// withLabel: hiện cả chữ (trang chi tiết); mặc định nút tròn 36px chỉ có icon (thẻ học bổng UI 2.0).
// isSaved: danh sách đã kèm is_saved thì truyền vào, nút khỏi tải cả danh sách đã lưu chỉ để biết mình tô hay không.
export default function SaveButton({ scholarshipId, isSaved: knownSaved, withLabel = false, className }) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { data: saved } = useSavedScholarships({ enabled: knownSaved === undefined });
  const toggleSave = useToggleSaveScholarship();

  const isInSavedList = (saved ?? []).some(
    (item) => item.scholarship?.id === scholarshipId || item.scholarship_id === scholarshipId
  );
  const isSaved = knownSaved ?? isInSavedList;

  const handleClick = () => {
    if (!isAuthenticated) {
      toast.error('Vui lòng đăng nhập để lưu học bổng');
      return;
    }
    toggleSave.mutate({ scholarshipId, isSaved });
  };

  const Icon = isSaved ? BookmarkIcon : BookmarkOutlineIcon;
  const savedTone = isSaved ? 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-50' : '';

  return (
    <Button
      type="button"
      variant="outline"
      size={withLabel ? 'default' : 'icon'}
      onClick={handleClick}
      disabled={toggleSave.isPending}
      aria-label={withLabel ? undefined : isSaved ? 'Bỏ lưu học bổng' : 'Lưu học bổng'}
      aria-pressed={isSaved}
      className={`${withLabel ? 'text-ui' : ''} ${cn(withLabel ? 'h-control gap-1.5 px-4' : 'size-9 border-line', savedTone, className)}`}
    >
      <Icon aria-hidden="true" />
      {withLabel && (isSaved ? 'Đã lưu' : 'Lưu học bổng')}
    </Button>
  );
}
