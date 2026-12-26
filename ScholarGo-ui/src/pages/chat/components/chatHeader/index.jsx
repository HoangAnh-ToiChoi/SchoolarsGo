import { Link } from 'react-router-dom';
import { Bars3Icon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import AssistantStatus from '~/pages/chat/components/assistantStatus';
import { ROUTES } from '~/utils/routes';

// Đầu khung chat: mở danh sách (màn hẹp), tên hội thoại, học bổng đang hỏi, trạng thái trợ lý
export default function ChatHeader({ title, scholarship, status, onOpenList }) {
  return (
    <div className="flex items-center gap-2 border-b border-line px-3 py-2">
      <Button type="button" variant="ghost" size="icon" onClick={onOpenList} aria-label="Mở danh sách hội thoại" className="size-11 shrink-0 lg:hidden">
        <Bars3Icon aria-hidden="true" />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-block-title text-heading">{title}</h1>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3">
          <AssistantStatus status={status} />
          {scholarship && (
            <Link
              to={ROUTES.scholarshipDetail(scholarship)}
              className="min-w-0 truncate rounded-control text-label font-semibold text-heading hover:text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Về: {scholarship.title}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
