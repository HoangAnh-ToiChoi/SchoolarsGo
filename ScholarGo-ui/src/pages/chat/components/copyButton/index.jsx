import { useState } from 'react';
import { CheckIcon, ClipboardDocumentIcon } from '@heroicons/react/20/solid';

import { COPY_RESET_MS } from '~/pages/chat/constants';

export default function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), COPY_RESET_MS);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? 'Đã sao chép' : 'Sao chép câu trả lời'}
      title={copied ? 'Đã sao chép' : 'Sao chép'}
      className="inline-flex size-7 items-center justify-center rounded-pill text-fg-muted transition-colors hover:bg-hover hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      {copied ? (
        <CheckIcon className="size-4 text-open-fg" aria-hidden="true" />
      ) : (
        <ClipboardDocumentIcon className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
