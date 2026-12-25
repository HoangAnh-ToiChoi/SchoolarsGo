import { QUICK_REPLIES } from '~/pages/chat/constants';

// Hàng chip gợi ý câu hỏi nhanh theo UI 2.0 (viên thuốc viền mảnh, hover đổi viền đậm).
export default function QuickReplyChips({ onSelect }) {
  return (
    <div className="shrink-0 px-4 pb-2.5 sm:px-6">
      <div className="mx-auto flex max-w-3xl flex-wrap gap-2">
        {QUICK_REPLIES.map(({ text, icon: Icon }) => (
          <button
            key={text}
            type="button"
            onClick={() => onSelect(text)}
            className="inline-flex h-chip items-center gap-1.5 rounded-pill border border-line bg-surface px-3.5 text-label font-semibold text-heading transition-colors hover:border-line-strong hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <Icon className="size-3.5 text-fg-muted" aria-hidden="true" />
            <span>{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
