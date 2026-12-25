import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import ChatSkeleton from '~/pages/chat/components/chatSkeleton';
import ChatStatusError from '~/pages/chat/components/chatStatusError';
import ChatWorkspace from '~/pages/chat/components/chatWorkspace';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { useChatAiStatus } from '~/pages/chat/hooks';
import { isQueryOffline } from '~/utils/queryStatus';

// Trợ lý AI (/chat): hỏi trạng thái + đồng ý trước; chưa đồng ý (hoặc đồng ý bản cũ) vẫn chat ở chế độ cơ bản
export default function ChatPage() {
  const status = useChatAiStatus();
  const isSlow = useSlowLoading(status.isLoading);

  if (status.isLoading) return <ChatSkeleton notice={isSlow && <SlowLoading />} />;
  // Mất mạng thì chưa biết trạng thái trợ lý: không dựng khung chat từ dữ liệu rỗng
  if (isQueryOffline(status, Boolean(status.data))) {
    return <StateNotice tone="offline" description="Trợ lý sẽ mở lại ngay khi có mạng." onRetry={status.refetch} />;
  }
  if (status.isError) {
    return <ChatStatusError message={status.error?.message} onRetry={() => status.refetch()} isRetrying={status.isFetching} />;
  }

  return <ChatWorkspace status={status.data} />;
}
