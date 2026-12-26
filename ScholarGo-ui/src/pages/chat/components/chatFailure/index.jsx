import { ExclamationCircleIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';

export default function ChatFailure({ message, onRetry, disabled, loading }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control border border-urgent-line bg-urgent-bg px-3 py-2 text-ui text-urgent-fg">
      <ExclamationCircleIcon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{message}</span>
      <Button type="button" variant="outline" onClick={onRetry} disabled={disabled} loading={loading}>
        Thử lại
      </Button>
    </div>
  );
}
