import ChatHeader from '~/pages/chat/components/chatHeader';
import ChatInput from '~/pages/chat/components/chatInput';
import MessageList from '~/pages/chat/components/messageList';
import QuickReplyChips from '~/pages/chat/components/quickReplyChips';
import WelcomeScreen from '~/pages/chat/components/welcomeScreen';
import { useChatConversation } from '~/pages/chat/hooks';

// Trang Hỏi AI UI 2.0 (Khuôn C): một luồng hội thoại duy nhất nối với GET /chat/history thật (không vẽ sidebar đa phiên giả).
export default function ChatPage() {
  const chat = useChatConversation();

  return (
    <section
      aria-label="Trò chuyện với trợ lý AI"
      className="flex h-[calc(100dvh-13rem)] min-h-calendar flex-col overflow-hidden rounded-tile border border-line bg-surface shadow-tile md:h-[calc(100dvh-10rem)]"
    >
      <ChatHeader isLoading={chat.isLoading} />

      <div className="flex-1 overflow-y-auto">
        {chat.isEmptyChat ? (
          <WelcomeScreen onQuickReply={chat.sendMessage} />
        ) : (
          <MessageList
            messages={chat.messages}
            hasHistory={chat.hasHistory}
            isLoading={chat.isLoading}
            bottomRef={chat.bottomRef}
          />
        )}
      </div>

      {chat.showQuickChips && <QuickReplyChips onSelect={chat.sendMessage} />}

      <ChatInput
        input={chat.input}
        setInput={chat.setInput}
        onSend={chat.sendMessage}
        isLoading={chat.isLoading}
        inputRef={chat.inputRef}
      />
    </section>
  );
}
