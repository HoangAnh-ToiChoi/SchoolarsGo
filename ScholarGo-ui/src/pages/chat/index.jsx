import SlowLoading from '~/components/common/slowLoading';
import ChatSkeleton from '~/pages/chat/components/chatSkeleton';
import ChatStatusError from '~/pages/chat/components/chatStatusError';
import ChatWorkspace from '~/pages/chat/components/chatWorkspace';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { useChatAiStatus } from '~/pages/chat/hooks';

// Trợ lý AI (/chat): hỏi trạng thái + đồng ý trước; chưa đồng ý (hoặc đồng ý bản cũ) vẫn chat ở chế độ cơ bản
export default function ChatPage() {
  const status = useChatAiStatus();
  const isSlow = useSlowLoading(status.isLoading);

  if (status.isLoading) return <ChatSkeleton notice={isSlow && <SlowLoading />} />;
  if (status.isError) {
    return <ChatStatusError message={status.error?.message} onRetry={() => status.refetch()} isRetrying={status.isFetching} />;
  }

  return <ChatWorkspace status={status.data} />;
}
