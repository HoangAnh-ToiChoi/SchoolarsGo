import { ArrowTopRightOnSquareIcon } from '@heroicons/react/20/solid';

import { safeUrl } from '~/utils/security';

// Link ra web ngoài, địa chỉ do bộ kéo lấy về nên không tin được: URL không phải http(s) thì chỉ hiện chữ
export default function ExternalLink({ url, children }) {
  const href = safeUrl(url);
  if (!href) return <span className="text-fg-muted">{children}</span>;

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="relative inline-flex items-center gap-1 rounded-sm text-fg-secondary underline-offset-4 hover:text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
      {children}
      <ArrowTopRightOnSquareIcon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only"> (mở trong tab mới)</span>
    </a>
  );
}
