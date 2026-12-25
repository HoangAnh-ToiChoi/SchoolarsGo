import { useId, useState } from 'react';
import { PaperAirplaneIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { AI_HINT, BASIC_HINT, CHAT_MAX_LENGTH, KEYS_HINT } from '~/pages/chat/constants';
import { getLengthCounter } from '~/pages/chat/helpers';
import { useReturnFocus } from '~/pages/chat/hooks';

// Ô nhập và bản sao vô hình của nó phải cùng khung, cùng cỡ chữ thì ô nhập mới cao đúng bằng nội dung
const FIELD_CLASS = 'col-start-1 row-start-1 max-h-40 min-h-11 min-w-0 rounded-input border px-4 py-2.5 text-ui';
const COUNTER_CLASS = { count: '', warn: 'font-semibold text-soon-fg', full: 'font-semibold text-danger-600' };

// Enter gửi, Shift+Enter xuống dòng. Đang trả lời (`disabled`) thì khóa gửi: backend chỉ chạy một lượt mỗi người
export default function ChatComposer({ onSend, disabled, isBasic }) {
  const inputId = useId();
  const hintId = useId();
  const [text, setText] = useState('');
  const { formRef, inputRef } = useReturnFocus(disabled);
  const canSend = !disabled && text.trim().length > 0;
  const counter = getLengthCounter(text.length);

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
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="border-t border-line p-3"
    >
      <label htmlFor={inputId} className="sr-only">
        Câu hỏi cho trợ lý
      </label>
      <div className="flex items-end gap-2">
        <div className="grid min-w-0 flex-1 grid-cols-1">
          {/* Kéo ô nhập cao theo số dòng đang gõ; quá max-h thì dừng và ô nhập tự cuộn. Dấu cách cuối giữ chỗ cho dòng mới còn trống */}
          <span aria-hidden="true" className={`${FIELD_CLASS} invisible overflow-hidden whitespace-pre-wrap break-words`}>
            {`${text} `}
          </span>
          <textarea
            ref={inputRef}
            id={inputId}
            rows={1}
            value={text}
            maxLength={CHAT_MAX_LENGTH}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Nhập câu hỏi về học bổng…"
            aria-describedby={hintId}
            className={`${FIELD_CLASS} resize-none border-line-strong bg-surface text-fg placeholder:text-fg-muted focus-visible:border-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40`}
          />
        </div>
        <Button type="submit" size="icon" disabled={!canSend} aria-label="Gửi câu hỏi" className="size-11 shrink-0">
          <PaperAirplaneIcon aria-hidden="true" />
        </Button>
      </div>

      <div className="mt-1.5 flex items-start gap-3 text-label-sm text-fg-muted">
        <p id={hintId} className="min-w-0 flex-1 text-center">
          {/* Điện thoại, máy tính bảng không có Shift+Enter để nhắc */}
          <span className="hidden mouse:inline">{KEYS_HINT} · </span>
          {isBasic ? BASIC_HINT : AI_HINT}
        </p>
        {counter && <span className={`shrink-0 tabular-nums ${COUNTER_CLASS[counter.level]}`}>{counter.label}</span>}
      </div>
      {/* Luôn có sẵn trong trang để trình đọc màn hình đọc khi chữ hiện ra */}
      <p role="status" className="text-center text-label-sm font-semibold text-danger-600">
        {counter?.note}
      </p>
    </form>
  );
}
