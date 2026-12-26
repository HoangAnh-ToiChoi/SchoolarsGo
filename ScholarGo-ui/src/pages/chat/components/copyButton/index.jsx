import { CheckIcon, ClipboardDocumentIcon } from '@heroicons/react/20/solid';

import { useCopyText } from '~/pages/chat/hooks';

// Nút dưới mỗi câu trả lời của trợ lý. Chép xong đổi dấu tích kèm chữ trong 2 giây
export default function CopyButton({ text }) {
  const { copied, copy } = useCopyText();

  return (
    <button
      type="button"
      onClick={() => copy(text)}
      aria-label={copied ? 'Đã sao chép' : 'Sao chép câu trả lời'}
      title={copied ? 'Đã sao chép' : 'Sao chép'}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-pill px-3 text-label font-medium text-fg-muted transition-colors hover:bg-hover hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      {copied ? (
        <CheckIcon className="size-4 text-open-fg" aria-hidden="true" />
      ) : (
        <ClipboardDocumentIcon className="size-4" aria-hidden="true" />
      )}
      {copied && 'Đã sao chép'}
    </button>
  );
}
