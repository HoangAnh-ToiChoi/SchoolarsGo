import { SparklesIcon } from '@heroicons/react/24/outline';

import { QUICK_REPLIES } from '~/pages/chat/constants';

export default function WelcomeScreen({ onQuickReply }) {
  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-5 py-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-pill bg-heading text-white">
        <SparklesIcon className="size-7" aria-hidden="true" />
      </span>

      <h2 className="mt-5 text-page-title text-heading">Hỏi như hỏi đàn anh đi trước</h2>
      <p className="mt-2 max-w-md text-ui-lg text-fg-muted">
        ScholarsBot đọc hồ sơ học tập của bạn và chỉ gợi ý học bổng có thật trên ScholarsGo.
      </p>

      <div className="mt-7 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
        {QUICK_REPLIES.map(({ text, icon: Icon }) => (
          <button
            key={text}
            type="button"
            onClick={() => onQuickReply(text)}
            className="flex min-h-12 items-center gap-3 rounded-inner border border-line bg-surface px-4 py-3 text-left text-ui font-medium text-heading transition-colors hover:border-line-strong hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-canvas text-fg-secondary">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="line-clamp-2">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
