import { useId, useState } from 'react';
import { PaperAirplaneIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { CHAT_MESSAGE_MAX } from '~/pages/chat/constants';

// Ô nhập và bản sao vô hình của nó phải cùng khung, cùng cỡ chữ thì ô nhập mới cao đúng bằng nội dung
const FIELD_CLASS = 'col-start-1 row-start-1 max-h-40 min-h-11 min-w-0 rounded-input border px-4 py-2.5 text-ui';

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
      <div className="grid min-w-0 flex-1 grid-cols-1">
        {/* Kéo ô nhập cao theo số dòng đang gõ; quá max-h thì dừng và ô nhập tự cuộn. Dấu cách cuối giữ chỗ cho dòng mới còn trống */}
        <span aria-hidden="true" className={`${FIELD_CLASS} invisible overflow-hidden whitespace-pre-wrap break-words`}>
          {`${text} `}
        </span>
        <textarea
          id={inputId}
          rows={1}
          value={text}
          maxLength={CHAT_MESSAGE_MAX}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Nhập câu hỏi về học bổng…"
          className={`${FIELD_CLASS} resize-none border-line-strong bg-surface text-fg placeholder:text-fg-muted focus-visible:border-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40`}
        />
      </div>
      <Button type="submit" size="icon" disabled={!canSend} aria-label="Gửi câu hỏi" className="size-11 shrink-0">
        <PaperAirplaneIcon aria-hidden="true" />
      </Button>
    </form>
  );
}
