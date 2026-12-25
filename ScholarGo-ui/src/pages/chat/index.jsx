import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import { Button } from '~/components/ui/button';
import ChatSkeleton from '~/pages/chat/components/chatSkeleton';
import ChatWorkspace from '~/pages/chat/components/chatWorkspace';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { useChatAiStatus } from '~/pages/chat/hooks';
import { isQueryFailed, isQueryOffline } from '~/utils/queryStatus';

// Trợ lý AI (/chat): hỏi trạng thái + đồng ý trước; chưa đồng ý (hoặc đồng ý bản cũ) vẫn chat ở chế độ cơ bản
export default function ChatPage() {
  const status = useChatAiStatus();
  const isSlow = useSlowLoading(status.isLoading);

  if (status.isLoading) return <ChatSkeleton notice={isSlow && <SlowLoading />} />;
  // Mất mạng thì chưa biết trạng thái trợ lý: không dựng khung chat từ dữ liệu rỗng
  if (isQueryOffline(status, Boolean(status.data))) {
    return <StateNotice tone="offline" description="Trợ lý sẽ mở lại ngay khi có mạng." onRetry={status.refetch} />;
  }
  if (isQueryFailed(status, Boolean(status.data))) {
    return (
      <StateNotice tone="error" title="Không mở được trợ lý" description={status.error?.message || 'Có lỗi khi kết nối máy chủ, vui lòng thử lại.'}>
        <Button type="button" variant="outline" onClick={() => status.refetch()} loading={status.isFetching} className="mt-4">
          Thử lại
        </Button>
      </StateNotice>
    );
  }

  return (
    <Reveal className="min-w-0">
      <ChatWorkspace status={status.data} />
    </Reveal>
  );
}
