import { BASIC_MODE_LABEL, BASIC_LABEL } from '~/pages/chat/constants';
import { getAssistantMode } from '~/pages/chat/helpers';
import { cn } from '~/utils/cn';

// Trạng thái laptop chạy chatbot (GET /chatAi/status, cache 60 giây ở backend); chưa đồng ý dùng AI thì luôn chế độ cơ bản
export default function AssistantStatus({ status }) {
  const { isBasic, canEnable } = getAssistantMode(status);

  if (canEnable) {
    return (
      <p className="inline-flex min-w-0 items-center gap-1.5 text-label text-fg-muted">
        <span className="size-2 shrink-0 rounded-full bg-fg-muted" aria-hidden="true" />
        <span className="truncate">{BASIC_LABEL}</span>
      </p>
    );
  }
  const waiting = status.queueLength > 0 ? ` · ${status.queueLength} câu đang chờ` : '';

  return (
    // Không gộp text-label với màu text-* qua cn(): tailwind-merge xóa mất cỡ chữ
    <p className={`inline-flex min-w-0 items-center gap-1.5 text-label ${isBasic ? 'text-soon-fg' : 'text-open-fg'}`}>
      <span className={cn('size-2 shrink-0 rounded-full', isBasic ? 'bg-soon-fg' : 'bg-open-fg')} aria-hidden="true" />
      <span className="truncate">{isBasic ? BASIC_MODE_LABEL : `Trợ lý AI đang bật${waiting}`}</span>
    </p>
  );
}
