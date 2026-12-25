import { SignalSlashIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { cn } from '~/utils/cn';

const TONES = {
  offline: { role: 'status', className: 'flex flex-col items-center border-dashed' },
  error: { role: 'alert' },
  empty: { className: 'border-dashed' },
};

// Khối thay cho nội dung trang khi mất mạng, lỗi tải hoặc danh sách rỗng.
// flat: bỏ bóng (trang Khám phá, Tin tức); children: nút riêng thay cho "Thử lại".
export default function StateNotice({ tone, title, description, onRetry, flat = false, className, children }) {
  const isOffline = tone === 'offline';
  const { role, className: toneClass } = TONES[tone];

  return (
    <div
      role={role}
      className={cn('rounded-tile border border-line bg-surface p-10 text-center', !flat && 'shadow-tile', toneClass, className)}
    >
      {isOffline && <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />}
      <p className={`text-block-title text-heading${isOffline ? ' mt-3' : ''}`}>
        {title ?? (isOffline && 'Đang chờ kết nối mạng')}
      </p>
      {description && <p className="mt-1 text-ui text-fg-muted">{description}</p>}
      {onRetry && (
        <Button type="button" variant="outline" onClick={() => onRetry()} className="mt-4">
          Thử lại
        </Button>
      )}
      {children}
    </div>
  );
}
