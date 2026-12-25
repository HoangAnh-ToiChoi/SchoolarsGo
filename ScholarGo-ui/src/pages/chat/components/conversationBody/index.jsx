import StateNotice from '~/components/common/stateNotice';
import { Button } from '~/components/ui/button';
import ChatFailure from '~/pages/chat/components/chatFailure';
import ChatWelcome from '~/pages/chat/components/chatWelcome';
import MessageList, { MessageListSkeleton } from '~/pages/chat/components/messageList';
import { SCHOLARSHIP_QUESTIONS, SUGGESTED_QUESTIONS } from '~/pages/chat/constants';
import { getConversationView } from '~/pages/chat/helpers';

function ConversationMessage({ title, actionLabel, onAction }) {
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <p className="text-block-title text-heading">{title}</p>
      <Button type="button" variant="outline" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}

const AI_WELCOME = 'Trợ lý trả lời dựa trên dữ liệu của ScholarsGo và ghi số nguồn [n] để bạn kiểm tra lại.';
const BASIC_WELCOME = 'Chế độ cơ bản trả lời bằng tra cứu có sẵn trên ScholarsGo. Bật trợ lý AI để có câu trả lời kèm nguồn.';
const HISTORY_FAILED = 'Chưa tải được đủ hội thoại này, có thể còn thiếu tin.';

// Thân khung chat theo 5 trạng thái: đang tải, mất mạng, lỗi (thử lại), rỗng (gợi ý câu hỏi), có tin
export default function ConversationBody({ conversationId, query, chat, scholarship, basic, onStartNew }) {
  const view = getConversationView({ conversationId, query, hasTurn: Boolean(chat.turn) });
  const failure = chat.failure && <ChatFailure message={chat.failure.message} onRetry={chat.retry} disabled={chat.isStreaming} />;

  if (view === 'loading') return <MessageListSkeleton />;
  if (view === 'offline') {
    return <StateNotice tone="offline" flat description="Hội thoại sẽ tải lại ngay khi có mạng." onRetry={query.refetch} className="m-auto max-w-md" />;
  }
  if (view === 'missing') {
    return <ConversationMessage title="Không tìm thấy hội thoại này, có thể đã bị xóa." actionLabel="Bắt đầu hội thoại mới" onAction={onStartNew} />;
  }
  if (view === 'error') {
    return <ConversationMessage title="Không tải được hội thoại." actionLabel="Thử lại" onAction={() => query.refetch()} />;
  }
  if (view === 'empty') {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <ChatWelcome
          title={scholarship ? `Hỏi về ${scholarship.title}` : 'Bạn muốn hỏi gì về học bổng?'}
          description={basic ? BASIC_WELCOME : AI_WELCOME}
          questions={scholarship ? SCHOLARSHIP_QUESTIONS : SUGGESTED_QUESTIONS}
          onAsk={chat.send}
          disabled={chat.isStreaming}
        />
        {failure}
      </div>
    );
  }

  // Khung đang hiện tin (lượt vừa hỏi, hoặc tin đã có) mà lịch sử tải hỏng: không im lặng, báo còn thiếu tin cũ kèm nút tải lại.
  // 404 thì không có gì để tải lại: lượt chạy xong khung chuyển sang "Không tìm thấy hội thoại này"
  const isHistoryMissing = Boolean(conversationId) && query.isError && query.error?.status !== 404;
  const footer = (isHistoryMissing || failure) && (
    <div className="flex flex-col gap-2">
      {isHistoryMissing && <ChatFailure message={HISTORY_FAILED} onRetry={() => query.refetch()} disabled={query.isFetching} />}
      {failure}
    </div>
  );
  return <MessageList messages={query.data?.messages ?? []} turn={chat.turn} footer={footer} />;
}
