import { useId } from 'react';
import { useSelector } from 'react-redux';
import { BellAlertIcon } from '@heroicons/react/24/solid';

import AlertLimitPicker from '~/components/common/alertLimitPicker';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useAlertLimit, useAlerts, useFollowFilters, useToggleAlert } from '~/hooks/useAlerts';
import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { findFollowedAlert, findUnfollowableKey, getFollowHint, pickUsedFilters, summarizeFilters } from '~/utils/scholarshipFilter';
import { cn } from '~/utils/cn';

// Một dòng trạng thái + một hành động: chưa theo dõi → "Báo tôi…"; đang theo dõi → "Đang theo dõi · Hủy";
// đã tắt → "Bật lại". Cạnh đó: đang theo dõi bao nhiêu + chọn tối đa 1 · 3 · 5; câu "bộ lọc cũ nhất sẽ bị xóa" chỉ hiện khi đã đủ
export default function FollowFilters({ draft, isOpen }) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { data: alerts, isLoading: isAlertsLoading } = useAlerts({ enabled: isOpen });
  const { follow, isPending } = useFollowFilters();
  const toggle = useToggleAlert();
  const limit = useAlertLimit({ enabled: isOpen });
  const hintId = useId();

  const filters = pickUsedFilters(draft);
  const isEmpty = Object.keys(filters).length === 0;
  const followed = findFollowedAlert(alerts, filters);
  const hint = followed ? null : getFollowHint(filters);
  const showCount = isAuthenticated && alerts;
  const isFull = showCount && !followed && alerts.length >= limit;
  const busy = isPending || toggle.isPending;

  const handleFollow = (event) => {
    // Nút không gửi form nên tự hỏi trình duyệt: GPA, IELTS ngoài khoảng thì báo ngay tại ô
    if (event.currentTarget.form.reportValidity()) follow(filters);
  };

  // Chưa biết đang theo dõi gì thì chưa hiện nút: hiện sớm là "Báo tôi…" rồi nhảy sang "Đang theo dõi"
  if (isAlertsLoading) return <Skeleton className="mt-4 h-9 w-72 max-w-full rounded-pill" role="status" aria-label="Đang tải bộ lọc theo dõi" />;

  return (
    <div className="mt-4 flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {followed?.enabled ? (
          <p className="flex min-h-9 items-center gap-2 rounded-pill bg-brand-50 pl-3 pr-1 text-ui font-medium text-heading">
            <BellAlertIcon className="size-4 text-brand-600" aria-hidden="true" />
            Đang theo dõi bộ lọc này
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => toggle.mutate({ id: followed.id, enabled: false })}>
              Hủy
            </Button>
          </p>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={followed ? () => toggle.mutate({ id: followed.id, enabled: true }) : handleFollow}
            disabled={isEmpty || Boolean(findUnfollowableKey(filters)) || busy}
            aria-describedby={hint ? hintId : undefined}
            className="h-auto min-h-9 whitespace-normal text-ui"
          >
            <BellAlertIcon aria-hidden="true" />
            {followed ? 'Bật lại theo dõi bộ lọc này' : 'Báo tôi khi có học bổng mới như thế này'}
          </Button>
        )}
        {showCount && (
          <div className="flex items-center gap-2 text-xs text-fg-muted">
            <span>Đang theo dõi {alerts.length} · tối đa</span>
            <AlertLimitPicker limit={limit} alerts={alerts} />
          </div>
        )}
      </div>
      {hint && (
        <p id={hintId} className={cn('text-xs', isEmpty ? 'text-fg-muted' : 'text-soon-fg')}>
          {hint}
        </p>
      )}
      {isFull && (
        <p className="text-xs text-soon-fg">
          Đã đủ {limit} bộ lọc: theo dõi bộ lọc này sẽ xóa bộ lọc cũ nhất ({summarizeFilters(alerts[0].filters)}).
        </p>
      )}
    </div>
  );
}
