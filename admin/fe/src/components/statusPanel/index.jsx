import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import { Button } from '~/components/ui/button';

// Khối báo lỗi / mất mạng có nút thử lại, dùng cho bảng và biểu đồ
export default function StatusPanel({ isOffline = false, message, onRetry }) {
  const Icon = isOffline ? SignalSlashIcon : ExclamationCircleIcon;
  const text = isOffline ? 'Đang chờ kết nối mạng' : message;

  return (
    <div role={isOffline ? 'status' : 'alert'} className="flex h-full flex-col items-center justify-center p-8 text-center">
      <Icon className={`size-8 ${isOffline ? 'text-fg-muted' : 'text-urgent-fg'}`} aria-hidden="true" />
      <p className="mt-3 text-block-title text-heading">{text}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => onRetry()} className="mt-4">Thử lại</Button>
    </div>
  );
}
