import { InformationCircleIcon } from '@heroicons/react/20/solid';
import { useId } from 'react';

import CopyButton from '~/pages/chat/components/copyButton';
import MessageText from '~/pages/chat/components/messageText';
import SourceList from '~/pages/chat/components/sourceList';
import TurnMetrics from '~/pages/chat/components/turnMetrics';
import { getBasicModeLabel, getCopyText } from '~/pages/chat/helpers';
import { cn } from '~/utils/cn';

function BasicModeLabel({ reason }) {
  return (
    <p className="mb-2 inline-flex items-center gap-1 rounded-pill bg-soon-bg px-2 py-0.5 text-label font-semibold text-soon-fg">
      <InformationCircleIcon className="size-3.5" aria-hidden="true" />
      {getBasicModeLabel(reason)}
    </p>
  );
}

/**
 * Một tin nhắn. `progress` (lượt đang chạy) hiện dưới chữ đang nối dần; `today` để thẻ nguồn so hạn nộp;
 * `metrics` là số đo của lượt tạo ra tin này, chỉ có ở lượt hỏi trong phiên hiện tại.
 */
export default function MessageBubble({ message, today, progress, metrics }) {
  const isUser = message.role === 'user';
  const baseId = useId();
  const getSourceId = (number) => `${baseId}-source-${number}`;
  const copyText = getCopyText(message);

  const showSource = (number) => {
    const card = document.getElementById(getSourceId(number));
    card?.scrollIntoView({ block: 'nearest' });
    card?.focus({ preventScroll: true });
  };

  return (
    <li data-role={message.role} className={cn('flex min-w-0 flex-col', isUser ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'min-w-0 max-w-bubble rounded-tile px-4 py-3',
          isUser ? 'bg-heading text-white' : 'border border-line bg-surface text-fg'
        )}
      >
        <span className="sr-only">{isUser ? 'Bạn hỏi:' : 'Trợ lý trả lời:'}</span>
        {message.mode === 'basic' && <BasicModeLabel reason={message.basicReason} />}
        {message.content && <MessageText text={message.content} sources={isUser ? undefined : message.sources} onCite={showSource} />}
        {progress}
        {message.incomplete && (
          <p className="mt-2 text-label text-soon-fg">Câu trả lời bị ngắt giữa chừng, có thể chưa đầy đủ.</p>
        )}
        {!isUser && <SourceList sources={message.sources} content={message.content} today={today} getSourceId={getSourceId} />}
        {!isUser && <TurnMetrics metrics={metrics} />}
      </div>
      {copyText && <CopyButton text={copyText} />}
    </li>
  );
}
