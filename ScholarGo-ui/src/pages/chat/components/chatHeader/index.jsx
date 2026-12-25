import { SparklesIcon } from '@heroicons/react/20/solid';

// Đầu khung Hỏi AI UI 2.0: tiêu đề + dòng giải thích nguồn dữ liệu thật.
export default function ChatHeader({ isLoading }) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-heading text-white">
          <SparklesIcon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-card-title text-heading">Hỏi AI · ScholarsBot</h1>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-label text-fg-muted">
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-pill ${isLoading ? 'bg-brand-600' : 'bg-open-fg'}`}
            />
            {isLoading
              ? 'Đang soạn phản hồi…'
              : 'AI đọc hồ sơ của bạn · chỉ gợi ý học bổng có trên ScholarsGo'}
          </p>
        </div>
      </div>
    </header>
  );
}
