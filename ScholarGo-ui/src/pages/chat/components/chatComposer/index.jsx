import { useId, useState } from 'react';
import { PaperAirplaneIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { CHAT_MESSAGE_MAX } from '~/pages/chat/constants';

// Enter gửi, Shift+Enter xuống dòng. Đang trả lời thì khóa gửi: backend chỉ chạy một lượt mỗi người
export default function ChatComposer({ onSend, disabled }) {
  const inputId = useId();
  const [text, setText] = useState('');
  const canSend = !disabled && text.trim().length > 0;

  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-end gap-2 border-t border-line p-3"
    >
      <label htmlFor={inputId} className="sr-only">
        Câu hỏi cho trợ lý
      </label>
      <textarea
        id={inputId}
        rows={1}
        value={text}
        maxLength={CHAT_MESSAGE_MAX}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Nhập câu hỏi về học bổng…"
        className="max-h-40 min-h-control min-w-0 flex-1 resize-none rounded-input border border-line-strong bg-surface px-4 py-2.5 text-ui text-fg placeholder:text-fg-muted focus-visible:border-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      />
      <Button type="submit" size="icon" disabled={!canSend} aria-label="Gửi câu hỏi" className="size-11 shrink-0">
        <PaperAirplaneIcon aria-hidden="true" />
      </Button>
    </form>
  );
}
