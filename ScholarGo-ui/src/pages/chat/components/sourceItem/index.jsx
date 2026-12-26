import { ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router-dom';

import ExternalLink from '~/components/common/externalLink';
import SaveButton from '~/components/scholarship/saveButton';
import { Button } from '~/components/ui/button';
import { getDeadlineView, getSourceActions, getSourceLink } from '~/pages/chat/helpers';
import { formatDate } from '~/utils/format';

// Dòng tiêu đề cao 44px để dễ bấm. relative + overflow-hidden: chữ sr-only của link ngoài là absolute, không bị cắt ở đây thì khung tin nhắn cuộn ngang
const TITLE_CLASS = 'relative flex min-h-11 min-w-0 items-center overflow-hidden rounded-control font-semibold text-heading';
const LINK_CLASS = `${TITLE_CLASS} underline-offset-2 hover:text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40`;

function SourceTitle({ source }) {
  const link = getSourceLink(source);
  const title = <span className="min-w-0 truncate">{source.title || 'Nguồn'}</span>;
  if (link?.to) return <Link to={link.to} className={LINK_CLASS}>{title}</Link>;
  if (link?.href) return <ExternalLink href={link.href} className={LINK_CLASS}>{title}</ExternalLink>;
  return <span className={TITLE_CLASS}>{title}</span>;
}

function SourceDeadlines({ view }) {
  return (
    <div className="mt-0.5 flex flex-col text-fg-muted">
      <span className="font-semibold text-heading">{view.label}</span>
      {view.lines.length > 0 && (
        <ul aria-label="Các mốc hạn nộp">
          {view.lines.map((line) => <li key={line} className="break-words">{line}</li>)}
        </ul>
      )}
      {view.warning && <span className="text-heading">{view.warning}</span>}
      {view.checkedText && <span>{view.checkedText}</span>}
    </div>
  );
}

function SourceActions({ source }) {
  const { saveId, officialUrl } = getSourceActions(source);
  if (!saveId && !officialUrl) return null;

  return (
    <div role="group" aria-label={`Việc tiếp theo với ${source.title || 'nguồn này'}`} className="mt-2 flex flex-wrap gap-2">
      {saveId && <SaveButton scholarshipId={saveId} withLabel />}
      {officialUrl && (
        <Button asChild variant="outline" className="px-4">
          <ExternalLink href={officialUrl}>
            <ArrowTopRightOnSquareIcon aria-hidden="true" />
            {/* Cỡ chữ đặt ở đây: để trên Button thì tailwind-merge bỏ mất màu chữ của nút */}
            <span className="text-ui">Trang chính thức</span>
          </ExternalLink>
        </Button>
      )}
    </div>
  );
}

/** Một thẻ nguồn [n]. `id` để số [n] trong câu trả lời cuộn tới; `withActions` hiện nút Lưu, Trang chính thức. `today` dạng 'yyyy-MM-dd'. */
export default function SourceItem({ source, today, id, withActions = false }) {
  const deadlineView = getDeadlineView(source, today);

  return (
    // relative: chữ sr-only "(mở trong tab mới)" của link ngoài là absolute, không có khung chứa thì đẩy trang tràn ngang
    <li
      id={id}
      tabIndex={-1}
      className="relative flex min-w-0 items-baseline gap-2 rounded-control text-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <span className="shrink-0 rounded-pill bg-hover px-1.5 font-semibold text-heading">[{source.n}]</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <SourceTitle source={source} />
        {deadlineView && <SourceDeadlines view={deadlineView} />}
        {!deadlineView?.checkedText && source.updatedAt && <span className="text-fg-muted">Cập nhật {formatDate(source.updatedAt)}</span>}
        {withActions && <SourceActions source={source} />}
      </span>
    </li>
  );
}
