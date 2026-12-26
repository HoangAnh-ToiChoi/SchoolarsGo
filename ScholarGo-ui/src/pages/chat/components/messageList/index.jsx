import { Skeleton } from '~/components/ui/skeleton';
import MessageBubble from '~/pages/chat/components/messageBubble';
import { getTurnProgressLabel, hasQuestion } from '~/pages/chat/helpers';
import { useFollowTurn, useTurnMetrics, useVietnamToday } from '~/pages/chat/hooks';

function TurnProgress({ draft }) {
  return (
    <p role="status" className="mt-1 flex items-center gap-2 text-label text-fg-muted">
      <span className="size-3 shrink-0 animate-spin rounded-full border-2 border-line border-t-heading motion-reduce:animate-none" aria-hidden="true" />
      {getTurnProgressLabel(draft)}
    </p>
  );
}

function TurnMessages({ turn, today, isAsked }) {
  const { question, draft, streaming } = turn;
  const reply = { role: 'assistant', content: draft.content, mode: draft.mode, basicReason: draft.basicReason, sources: draft.sources };
  const hasReply = streaming || draft.content;

  return (
    <>
      {!isAsked && <MessageBubble message={{ role: 'user', content: question }} />}
      {hasReply && <MessageBubble message={reply} today={today} progress={streaming && <TurnProgress draft={draft} />} />}
    </>
  );
}

export function MessageListSkeleton() {
  return (
    <div role="status" aria-label="Đang tải tin nhắn" className="flex flex-col gap-3 p-4">
      <Skeleton className="ml-auto h-10 w-1/2 rounded-tile" />
      <Skeleton className="h-24 w-4/5 rounded-tile" />
      <Skeleton className="ml-auto h-10 w-2/5 rounded-tile" />
      <Skeleton className="h-16 w-3/4 rounded-tile" />
    </div>
  );
}

/** Tin đã lưu + lượt đang chạy. Chữ trả lời nối dần nên vùng này là live region lịch sự. */
export default function MessageList({ messages, turn, footer }) {
  const lastLength = turn?.draft.content.length ?? 0;
  const scrollRef = useFollowTurn(`${messages.length}:${turn?.question ?? ''}:${lastLength}`, Boolean(footer));
  const today = useVietnamToday();
  const turnMetrics = useTurnMetrics();
  // Thử lại: câu hỏi đã nằm trong các tin ở trên, không hiện lần hai
  const isAsked = hasQuestion(messages, turn?.clientMessageId);

  return (
    // relative: chữ sr-only trong tin nhắn là absolute, không có khung neo thì vị trí tính theo cả trang và hội thoại dài làm trang dư khoảng trắng
    <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto p-4">
      <ol aria-live="polite" aria-label="Tin nhắn" className="flex flex-col gap-3">
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} today={today} metrics={turnMetrics[message.id]} />
        ))}
        {turn && <TurnMessages turn={turn} today={today} isAsked={isAsked} />}
      </ol>
      {footer && <div className="mt-3">{footer}</div>}
    </div>
  );
}
