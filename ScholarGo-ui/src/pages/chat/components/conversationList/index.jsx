import { PlusIcon, TrashIcon } from '@heroicons/react/20/solid';

import StateNotice from '~/components/common/stateNotice';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import WithdrawConsentButton from '~/pages/chat/components/withdrawConsentButton';
import { NEW_CONVERSATION_LABEL } from '~/pages/chat/constants';
import { cn } from '~/utils/cn';
import { formatDate } from '~/utils/format';
import { isQueryFailed, isQueryOffline } from '~/utils/queryStatus';

function ListBody({ query, activeId, onSelect, onDelete, disabled }) {
  const { data, isLoading, refetch } = query;
  // Danh sách rỗng không tính là đã có dữ liệu: người mới hỏi câu đầu tiên mà tải lại hỏng thì phải báo, không được nói "Chưa có hội thoại nào"
  const hasItems = Boolean(data?.length);

  if (isLoading) {
    return (
      <div role="status" aria-label="Đang tải hội thoại" className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-control" />
        ))}
      </div>
    );
  }
  if (isQueryOffline(query, hasItems)) {
    return <StateNotice tone="offline" flat description="Danh sách sẽ tải lại khi có mạng." onRetry={refetch} className="p-4" />;
  }
  // Danh sách tải lại sau mỗi lượt hỏi: lần đó hỏng thì vẫn hiện danh sách cũ
  if (isQueryFailed(query, hasItems)) {
    return <StateNotice tone="error" flat title="Không tải được danh sách hội thoại." onRetry={refetch} className="p-4" />;
  }
  if (!hasItems) {
    return <p className="px-1 text-ui text-fg-muted">Chưa có hội thoại nào. Câu hỏi đầu tiên sẽ tạo hội thoại mới.</p>;
  }

  return (
    <ul className="flex flex-col gap-1">
      {data.map((item) => {
        const active = item.id === activeId;
        return (
          <li key={item.id} className={cn('group flex items-center gap-1 rounded-control', active ? 'bg-hover' : 'hover:bg-hover')}>
            <button
              type="button"
              onClick={() => onSelect(item.id)}
              disabled={disabled}
              aria-current={active ? 'true' : undefined}
              className="flex min-w-0 flex-1 flex-col rounded-control px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60"
            >
              <span className={`truncate text-ui ${active ? 'font-semibold text-heading' : 'text-fg'}`}>
                {item.title || 'Hội thoại'}
              </span>
              <span className="text-label text-fg-muted">{formatDate(item.updated_at)}</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(item)}
              disabled={disabled}
              aria-label={`Xóa hội thoại ${item.title || ''}`.trim()}
              className="flex size-11 shrink-0 items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-urgent-bg hover:text-urgent-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// Cột hội thoại: nút tạo mới + danh sách (mới cập nhật trước). Đang trả lời thì khóa để không bỏ dở lượt
export default function ConversationList({ query, activeId, onSelect, onNew, onDelete, disabled, consented }) {
  return (
    <nav aria-label="Hội thoại" className="flex min-h-0 flex-1 flex-col gap-3">
      <Button type="button" variant="outline" onClick={onNew} disabled={disabled} className="w-full">
        <PlusIcon aria-hidden="true" />
        {NEW_CONVERSATION_LABEL}
      </Button>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ListBody query={query} activeId={activeId} onSelect={onSelect} onDelete={onDelete} disabled={disabled} />
      </div>
      {consented && (
        <div className="border-t border-line pt-2">
          <WithdrawConsentButton disabled={disabled} />
        </div>
      )}
    </nav>
  );
}
