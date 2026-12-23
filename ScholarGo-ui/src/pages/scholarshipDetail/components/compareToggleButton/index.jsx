import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CheckIcon, PlusIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import {
  compareToggled,
  MAX_COMPARE,
  selectCompareItems,
  selectIsCompared,
} from '~/store/slices/comparisonSlice';
import { cn } from '~/utils/cn';

// Nút "+ So sánh" trên trang chi tiết (header + thanh dính đáy mobile): tối đa 3 học bổng trong khay so sánh.
export default function CompareToggleButton({ scholarship, className }) {
  const dispatch = useDispatch();
  const isCompared = useSelector(selectIsCompared(scholarship?.id));
  const compareItems = useSelector(selectCompareItems);

  const handleToggle = () => {
    if (!scholarship?.id) return;
    if (!isCompared && compareItems.length >= MAX_COMPARE) {
      toast.error(`Chỉ so sánh tối đa ${MAX_COMPARE} học bổng cùng lúc.`);
      return;
    }
    dispatch(compareToggled(scholarship));
  };

  return (
    <Button
      type="button"
      variant={isCompared ? 'secondary' : 'outline'}
      aria-pressed={isCompared}
      onClick={handleToggle}
      className={cn('gap-1.5 px-4', className)}
    >
      {isCompared ? <CheckIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
      {isCompared ? 'Đang so sánh' : 'So sánh'}
    </Button>
  );
}
