import { useState } from 'react';

import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet';
import ChatComposer from '~/pages/chat/components/chatComposer';
import ChatHeader from '~/pages/chat/components/chatHeader';
import ConversationBody from '~/pages/chat/components/conversationBody';
import ConversationList from '~/pages/chat/components/conversationList';
import DeleteConversationDialog from '~/pages/chat/components/deleteConversationDialog';
import EnableAiBar from '~/pages/chat/components/enableAiBar';
import { useScholarship } from '~/hooks/useScholarship';
import { NEW_CONVERSATION_LABEL } from '~/pages/chat/constants';
import { useChatSelection, useChatTurn, useConversation, useConversations, useDeleteConversation } from '~/pages/chat/hooks';
import { canLoadConversation, getAssistantMode } from '~/pages/chat/helpers';

// Cột hội thoại (lg+) hoặc menu trượt (màn hẹp) + khung chat
export default function ChatWorkspace({ status }) {
  const selection = useChatSelection();
  const { conversationId } = selection;
  const conversations = useConversations({ enabled: true });
  const [deletedId, setDeletedId] = useState(null);
  const conversation = useConversation(conversationId, { enabled: canLoadConversation(conversationId, deletedId) });
  // Lịch sử chưa về (hoặc tải hỏng) thì tên hội thoại lấy từ dòng của nó trong danh sách bên trái
  const listed = conversations.data?.find((item) => item.id === conversationId);
  const scholarshipId = selection.scholarshipId ?? conversation.data?.scholarship_id ?? null;
  const { data: scholarship } = useScholarship(scholarshipId);
  const chat = useChatTurn({ conversationId, scholarshipId: selection.scholarshipId, onCreated: selection.openCreated });
  const mode = getAssistantMode(status);
  const [listOpen, setListOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const removal = useDeleteConversation({
    onDeleted: (id) => {
      setPendingDelete(null);
      setDeletedId(id);
      if (id === conversationId) selection.startNew();
    },
  });

  const listProps = {
    query: conversations,
    activeId: conversationId,
    disabled: chat.isStreaming,
    consented: mode.isConsented,
    onSelect: (id) => {
      setListOpen(false);
      selection.select(id);
    },
    onNew: () => {
      setListOpen(false);
      selection.startNew();
    },
    onDelete: (item) => {
      removal.reset();
      setPendingDelete(item);
    },
  };

  return (
    <div className="grid h-chat min-h-96 min-w-0 grid-cols-1 gap-4 md:h-chat-md lg:grid-cols-chat">
      <aside className="hidden min-h-0 flex-col rounded-tile border border-line bg-surface p-3 lg:flex">
        <ConversationList {...listProps} />
      </aside>
      <Sheet open={listOpen} onOpenChange={setListOpen}>
        <SheetContent side="left" className="flex flex-col p-4 pt-14">
          <SheetTitle className="sr-only">Hội thoại</SheetTitle>
          <ConversationList {...listProps} />
        </SheetContent>
      </Sheet>

      <section aria-label="Khung chat" className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-tile border border-line bg-surface">
        <ChatHeader
          title={conversation.data?.title || listed?.title || NEW_CONVERSATION_LABEL}
          scholarship={scholarship}
          status={status}
          onOpenList={() => setListOpen(true)}
        />
        {!mode.isConsented && <EnableAiBar canEnable={mode.canEnable} hadOldVersion={Boolean(status.consent?.version)} />}
        <ConversationBody
          conversationId={conversationId}
          query={conversation}
          chat={chat}
          scholarship={scholarship}
          mode={mode}
          onStartNew={selection.startNew}
        />
        <ChatComposer onSend={chat.send} disabled={chat.isStreaming} isBasic={mode.isBasic} />
      </section>

      <DeleteConversationDialog
        conversation={pendingDelete}
        onClose={() => setPendingDelete(null)}
        // `?.` bắt buộc: React Compiler đọc giá trị này ngay lúc vẽ, khi chưa có hội thoại nào chờ xóa
        onConfirm={() => removal.mutate(pendingDelete?.id)}
        isPending={removal.isPending}
        errorMessage={removal.isError ? removal.error?.message || 'Không xóa được hội thoại, vui lòng thử lại.' : null}
      />
    </div>
  );
}
