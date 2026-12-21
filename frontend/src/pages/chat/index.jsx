import SlowLoading from '~/components/common/slowLoading';
import ChatSkeleton from '~/pages/chat/components/chatSkeleton';
import ChatStatusError from '~/pages/chat/components/chatStatusError';
import ChatWorkspace from '~/pages/chat/components/chatWorkspace';
import ConsentForm from '~/pages/chat/components/consentForm';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { useChatAiStatus } from '~/pages/chat/hooks';

// Trợ lý AI (/chat): hỏi trạng thái + đồng ý trước; chưa đồng ý (hoặc đồng ý bản cũ) thì hiện ô đồng ý
export default function ChatPage() {
  const status = useChatAiStatus();
  const isSlow = useSlowLoading(status.isLoading);

  if (status.isLoading) return <ChatSkeleton notice={isSlow && <SlowLoading />} />;
  if (status.isError) {
    return <ChatStatusError message={status.error?.message} onRetry={() => status.refetch()} isRetrying={status.isFetching} />;
  }
  if (!status.data?.consent?.chat) return <ConsentForm hadOldVersion={Boolean(status.data?.consent?.version)} />;

  return <ChatWorkspace status={status.data} />;
}
