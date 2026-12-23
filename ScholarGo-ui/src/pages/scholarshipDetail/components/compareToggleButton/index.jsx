import { CheckIcon, PlusIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { useCompareTray } from '~/hooks/useCompareTray';
import { cn } from '~/utils/cn';

// Nút "+ So sánh" trên trang chi tiết (header + thanh dính đáy mobile): tối đa 3 học bổng trong khay so sánh.
export default function CompareToggleButton({ scholarship, className }) {
  const tray = useCompareTray();
  const isCompared = tray.isCompared(scholarship?.id);

  return (
    <Button
      type="button"
      variant={isCompared ? 'secondary' : 'outline'}
      aria-pressed={isCompared}
      onClick={() => tray.toggleCompare(scholarship)}
      className={cn('gap-1.5 px-4', className)}
    >
      {isCompared ? <CheckIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
      {isCompared ? 'Đang so sánh' : 'So sánh'}
    </Button>
  );
}
