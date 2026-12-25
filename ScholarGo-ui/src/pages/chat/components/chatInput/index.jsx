import { PaperAirplaneIcon } from '@heroicons/react/20/solid';

import { CHAT_COUNTER_FROM, CHAT_MAX_LENGTH, CHAT_WARN_LENGTH } from '~/pages/chat/constants';

// Ô nhập tin nhắn dạng viên thuốc UI 2.0: Enter gửi, Shift + Enter không gửi.
export default function ChatInput({ input, setInput, onSend, isLoading, inputRef }) {
  const charCount = input.length;
  const charOver = charCount > CHAT_WARN_LENGTH;
  const canSend = Boolean(input.trim()) && !isLoading;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSend(input);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend(input);
    }
  };

  return (
    <div className="shrink-0 border-t border-line bg-surface px-4 py-3.5 sm:px-6">
      <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
        <div
          className={`flex h-control items-center gap-2 rounded-pill border bg-canvas pl-4 pr-1.5 transition-[border-color,background-color,box-shadow] focus-within:bg-surface focus-within:ring-2 ${
            charOver
              ? 'border-danger-600 focus-within:border-danger-600 focus-within:ring-danger-600/15'
              : 'border-line focus-within:border-brand-600 focus-within:ring-brand-600/15'
          }`}
        >
          <label htmlFor="chat-message-input" className="sr-only">
            Nhập câu hỏi cho trợ lý AI
          </label>
          <input
            id="chat-message-input"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Hỏi về học bổng, hồ sơ, giấy tờ cần nộp…"
            disabled={isLoading}
            maxLength={CHAT_MAX_LENGTH}
            className="min-w-0 flex-1 bg-transparent text-ui text-heading outline-none placeholder:text-fg-muted disabled:opacity-50"
          />

          {charCount > CHAT_COUNTER_FROM && (
            <span className={`shrink-0 text-label tabular-nums ${charOver ? 'font-semibold text-danger-600' : 'text-fg-muted'}`}>
              {charCount}/{CHAT_MAX_LENGTH}
            </span>
          )}

          <button
            type="submit"
            disabled={!canSend}
            aria-label="Gửi tin nhắn"
            className={`flex size-9 shrink-0 items-center justify-center rounded-pill transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
              canSend
                ? 'bg-brand-600 text-white hover:bg-brand-700'
                : 'cursor-not-allowed bg-track text-fg-muted'
            }`}
          >
            <PaperAirplaneIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1.5 text-center text-label-sm text-fg-muted">
          Nhấn Enter để gửi · Trả lời chỉ dựa trên dữ liệu học bổng có trên ScholarsGo
        </p>
      </form>
    </div>
  );
}
