import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { cn } from '~/utils/cn';

// Thẻ nhỏ thay cho một mục của Hồ sơ khi mất mạng hoặc lỗi tải
export default function LoadNotice({ isOffline, errorText, onRetry, className }) {
  return (
    <Card role={isOffline ? 'status' : 'alert'} className={cn('flex flex-col items-center p-6 text-center', className)}>
      {isOffline ? (
        <SignalSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
      ) : (
        <ExclamationCircleIcon className="size-8 text-urgent-fg" aria-hidden="true" />
      )}
      <p className="mt-2 text-ui font-semibold text-heading">{isOffline ? 'Đang chờ kết nối mạng.' : errorText}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => onRetry()} className="mt-3">
        Thử lại
      </Button>
    </Card>
  );
}
