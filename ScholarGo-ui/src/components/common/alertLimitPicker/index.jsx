import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import { useSetAlertLimit } from '~/hooks/useAlerts';
import { ALERT_LIMIT_OPTIONS } from '~/utils/constants';
import { cn } from '~/utils/cn';
import { summarizeFilters } from '~/utils/scholarshipFilter';

// Chọn số bộ lọc theo dõi tối đa: 3 nấc 1 · 3 · 5. Hạ xuống dưới số đang theo dõi thì hỏi trước,
// liệt kê đúng các bộ lọc cũ nhất sẽ bị xóa (alerts xếp cũ trước như GET /alerts)
export default function AlertLimitPicker({ limit, alerts }) {
  const setLimit = useSetAlertLimit();
  const [pending, setPending] = useState(null);

  const toRemove = pending ? alerts.slice(0, Math.max(alerts.length - pending, 0)) : [];

  const choose = (value) => {
    if (value === limit) return;
    if (alerts.length > value) return setPending(value);
    return setLimit.mutate(value);
  };

  const confirm = () => {
    setLimit.mutate(pending);
    setPending(null);
  };

  return (
    <>
      <div role="radiogroup" aria-label="Số bộ lọc theo dõi tối đa" className="inline-flex rounded-pill border border-line bg-surface p-0.5">
        {ALERT_LIMIT_OPTIONS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={value === limit}
            disabled={setLimit.isPending}
            onClick={() => choose(value)}
            className={cn(
              'h-8 min-w-10 rounded-pill px-3 text-ui font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50',
              value === limit ? 'bg-heading text-white' : 'text-fg-secondary hover:text-heading',
            )}
          >
            {value}
          </button>
        ))}
      </div>

      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <DialogHeader>
          <DialogTitle>Giảm xuống tối đa {pending} bộ lọc?</DialogTitle>
          <DialogDescription>
            Bạn đang theo dõi {alerts.length} bộ lọc. {toRemove.length} bộ lọc cũ nhất sẽ bị xóa:
          </DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1 pl-5 text-ui text-heading">
          {toRemove.map((alert) => <li key={alert.id}>{summarizeFilters(alert.filters)}</li>)}
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setPending(null)}>Giữ nguyên</Button>
          <Button type="button" onClick={confirm}>Giảm và xóa</Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
