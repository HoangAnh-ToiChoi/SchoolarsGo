import { Link } from 'react-router-dom';

import ExternalLink from '~/components/common/externalLink';
import { getSourceLink } from '~/pages/chat/helpers';
import { formatDate } from '~/utils/format';

const LINK_CLASS = 'min-w-0 truncate font-semibold text-heading underline-offset-2 hover:text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 rounded-control';

function SourceTitle({ source }) {
  const link = getSourceLink(source);
  const title = source.title || 'Nguồn';
  if (link?.to) return <Link to={link.to} className={LINK_CLASS}>{title}</Link>;
  if (link?.href) return <ExternalLink href={link.href} className={LINK_CLASS}>{title}</ExternalLink>;
  return <span className="min-w-0 truncate font-semibold text-heading">{title}</span>;
}

// Thẻ nguồn [n] khớp số trích trong câu trả lời
export default function SourceList({ sources }) {
  if (!sources?.length) return null;

  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="text-label font-semibold text-fg-muted">Nguồn</p>
      <ol className="mt-1.5 flex flex-col gap-1.5">
        {sources.map((source) => (
          // relative: chữ sr-only "(mở trong tab mới)" của link ngoài là absolute, không có khung chứa thì đẩy trang tràn ngang
          <li key={source.n} className="relative flex min-w-0 items-baseline gap-2 text-label">
            <span className="shrink-0 rounded-pill bg-hover px-1.5 font-semibold text-heading">[{source.n}]</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <SourceTitle source={source} />
              {source.updatedAt && <span className="text-fg-muted">Cập nhật {formatDate(source.updatedAt)}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
