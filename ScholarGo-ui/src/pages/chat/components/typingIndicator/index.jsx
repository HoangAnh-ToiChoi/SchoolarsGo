import { SparklesIcon } from '@heroicons/react/20/solid';

export default function TypingIndicator() {
  return (
    <div role="status" className="mb-3.5 flex items-end gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-heading text-white" aria-hidden="true">
        <SparklesIcon className="size-4" />
      </span>
      <div className="flex items-center gap-1.5 rounded-tile rounded-tl-sm border border-line bg-canvas px-4 py-3">
        <span className="sr-only">ScholarsBot đang trả lời…</span>
        <span aria-hidden="true" className="size-2 animate-bounce rounded-pill bg-fg-muted [animation-delay:0ms]" />
        <span aria-hidden="true" className="size-2 animate-bounce rounded-pill bg-fg-muted [animation-delay:150ms]" />
        <span aria-hidden="true" className="size-2 animate-bounce rounded-pill bg-fg-muted [animation-delay:300ms]" />
      </div>
    </div>
  );
}
