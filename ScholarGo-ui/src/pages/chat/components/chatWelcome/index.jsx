import { ChatBubbleLeftRightIcon } from '@heroicons/react/24/solid';

// Hội thoại rỗng: gợi ý vài câu hỏi, bấm là gửi luôn
export default function ChatWelcome({ title, description, questions, onAsk, disabled }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-2 py-8 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-hover text-heading">
        <ChatBubbleLeftRightIcon className="size-6" aria-hidden="true" />
      </span>
      <div>
        <p className="text-block-title text-heading">{title}</p>
        <p className="mt-1 max-w-md text-ui text-fg-muted">{description}</p>
      </div>
      <ul className="flex w-full max-w-md flex-col gap-2">
        {questions.map((question) => (
          <li key={question}>
            <button
              type="button"
              onClick={() => onAsk(question)}
              disabled={disabled}
              className="min-h-11 w-full rounded-control border border-line bg-surface px-4 py-2.5 text-left text-ui text-fg transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
