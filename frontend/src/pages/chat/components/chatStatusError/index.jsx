import { ExclamationTriangleIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';

export default function ChatStatusError({ message, onRetry, isRetrying }) {
  return (
    <Card role="alert" className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-urgent-bg text-urgent-fg">
        <ExclamationTriangleIcon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-block-title text-heading">Không mở được trợ lý</p>
      <p className="mt-1 max-w-sm text-sm text-fg-muted">{message || 'Có lỗi khi kết nối máy chủ, vui lòng thử lại.'}</p>
      <Button className="mt-5" onClick={onRetry} disabled={isRetrying}>
        {isRetrying ? 'Đang thử lại…' : 'Thử lại'}
      </Button>
    </Card>
  );
}
