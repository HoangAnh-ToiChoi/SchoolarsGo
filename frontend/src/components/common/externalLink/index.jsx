import { forwardRef } from 'react';

import { cn } from '~/utils/cn';
import { safeUrl } from '~/utils/security';

/**
 * Liên kết mở ra ngoài trong tab mới.
 * - Luôn có rel="noopener noreferrer" và target="_blank"
 * - Luôn có văn bản sr-only "(mở trong tab mới)" cho a11y
 * - Chỉ render khi href là http, https, mailto: link độc hại (javascript:, data:…) từ dữ liệu cào thì không có thẻ <a>
 * - forwardRef hỗ trợ Radix UI Slot (Button asChild)
 */
const ExternalLink = forwardRef(function ExternalLink(
  { href, children, className, ...props },
  ref
) {
  const safeHref = safeUrl(href);
  if (!safeHref) return null;

  return (
    <a
      ref={ref}
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(className)}
      {...props}
    >
      {children}
      <span className="sr-only"> (mở trong tab mới)</span>
    </a>
  );
});

export { ExternalLink };
export default ExternalLink;
