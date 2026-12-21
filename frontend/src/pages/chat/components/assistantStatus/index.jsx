import { BASIC_MODE_LABEL } from '~/pages/chat/constants';
import { cn } from '~/utils/cn';

// Trạng thái laptop chạy chatbot (GET /chatAi/status, cache 60 giây ở backend)
export default function AssistantStatus({ status }) {
  const online = Boolean(status?.online);
  const waiting = online && status.queueLength > 0 ? ` · ${status.queueLength} câu đang chờ` : '';

  return (
    // Không gộp text-label với màu text-* qua cn(): tailwind-merge xóa mất cỡ chữ
    <p className={`inline-flex min-w-0 items-center gap-1.5 text-label ${online ? 'text-open-fg' : 'text-soon-fg'}`}>
      <span className={cn('size-2 shrink-0 rounded-full', online ? 'bg-open-fg' : 'bg-soon-fg')} aria-hidden="true" />
      <span className="truncate">{online ? `Trợ lý AI đang bật${waiting}` : BASIC_MODE_LABEL}</span>
    </p>
  );
}
