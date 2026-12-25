import { PlusIcon, TrashIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import WithdrawConsentButton from '~/pages/chat/components/withdrawConsentButton';
import { cn } from '~/utils/cn';
import { formatDate } from '~/utils/format';
import { isQueryOffline } from '~/utils/queryStatus';

function ListBody({ query, activeId, onSelect, onDelete, disabled }) {
  const { data, isLoading, isError, refetch } = query;

  if (isLoading) {
    return (
      <div role="status" aria-label="Đang tải hội thoại" className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-control" />
        ))}
      </div>
    );
  }
  if (isQueryOffline(query, Boolean(data))) {
    return <p role="status" className="px-1 text-ui text-fg-muted">Đang chờ kết nối mạng, danh sách sẽ tải lại khi có mạng.</p>;
  }
  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-1 px-1 text-ui text-fg-muted">
        Không tải được danh sách hội thoại.
        <Button variant="link" className="px-0" onClick={() => refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }
  if (!data?.length) {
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
              className="flex size-10 shrink-0 items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-urgent-bg hover:text-urgent-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60"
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
        Hội thoại mới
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
