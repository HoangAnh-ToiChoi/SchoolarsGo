import { TrashIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { useAlertActions } from '~/pages/profile/hooks';
import { cn } from '~/utils/cn';

export default function AlertItem({ alert }) {
  const { summary, toggleEnabled, confirmRemove, isPending } = useAlertActions(alert);

  return (
    <li className="flex items-center justify-between gap-3 rounded-inner border border-line p-4">
      <div className="min-w-0">
        <p className="break-words text-ui font-medium text-fg">{summary}</p>
        <p className="mt-0.5 text-label text-fg-muted">{alert.enabled ? 'Đang báo' : 'Đã tắt'}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={alert.enabled}
          aria-label={`Báo học bổng mới: ${summary}`}
          onClick={toggleEnabled}
          disabled={isPending}
          className={cn(
            'flex h-6 w-11 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 focus-visible:ring-offset-2 disabled:opacity-50',
            alert.enabled ? 'bg-brand-600 hover:bg-brand-700' : 'bg-fg-muted hover:bg-fg-soft'
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-5 rounded-full bg-surface transition-transform duration-200 motion-reduce:transition-none',
              alert.enabled && 'translate-x-5'
            )}
          />
        </button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={confirmRemove}
          disabled={isPending}
          aria-label={`Xóa theo dõi ${summary}`}
          className="h-control w-10 text-fg-muted hover:bg-urgent-bg hover:text-urgent-fg"
        >
          <TrashIcon aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
