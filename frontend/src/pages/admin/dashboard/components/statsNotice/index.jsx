import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import { Button } from '~/components/ui/button';

// Dải thông báo thay cho 4 ô số khi mất mạng hoặc lỗi tải
export default function StatsNotice({ isOffline, onRetry }) {
  const Icon = isOffline ? SignalSlashIcon : ExclamationCircleIcon;

  return (
    <div
      role={isOffline ? 'status' : 'alert'}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-tile border p-5 ${
        isOffline ? 'border-dashed border-line bg-surface shadow-tile' : 'border-urgent-line bg-urgent-bg text-urgent-fg'
      }`}
    >
      <div className="flex items-center gap-3">
        <Icon className={`size-6 shrink-0${isOffline ? ' text-fg-muted' : ''}`} aria-hidden="true" />
        <p className={`text-ui font-medium${isOffline ? ' text-heading' : ''}`}>
          {isOffline
            ? 'Đang chờ kết nối mạng để tải số liệu tổng quan.'
            : 'Không thể tải dữ liệu thống kê. Kiểm tra quyền quản trị hoặc thử lại.'}
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={() => onRetry()}>Thử lại</Button>
    </div>
  );
}
