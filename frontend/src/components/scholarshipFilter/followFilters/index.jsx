import { useId } from 'react';
import { BellAlertIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { useFollowFilters } from '~/hooks/useAlerts';
import { findUnfollowableKey, getFollowHint, pickUsedFilters } from '~/utils/scholarshipFilter';
import { cn } from '~/utils/cn';

// Theo dõi đúng bộ lọc đang đặt trong bảng (kể cả khi chưa bấm "Tìm học bổng")
export default function FollowFilters({ draft }) {
  const { follow, isPending } = useFollowFilters();
  const hintId = useId();

  const filters = pickUsedFilters(draft);
  const isEmpty = Object.keys(filters).length === 0;
  const isUnfollowable = Boolean(findUnfollowableKey(filters));
  const hint = getFollowHint(filters);

  const handleClick = (event) => {
    // Nút không gửi form nên tự hỏi trình duyệt: GPA, IELTS ngoài khoảng thì báo ngay tại ô
    if (event.currentTarget.form.reportValidity()) follow(filters);
  };

  return (
    <div className="mt-4 flex flex-col gap-1.5">
      <Button
        type="button"
        variant="outline"
        onClick={handleClick}
        disabled={isEmpty || isUnfollowable || isPending}
        aria-describedby={hint ? hintId : undefined}
        className="h-auto min-h-9 w-full whitespace-normal text-ui sm:w-fit"
      >
        <BellAlertIcon aria-hidden="true" />
        Báo tôi khi có học bổng mới như thế này
      </Button>
      {hint && (
        <p id={hintId} className={cn('text-xs', isEmpty ? 'text-fg-muted' : 'text-soon-fg')}>
          {hint}
        </p>
      )}
    </div>
  );
}
