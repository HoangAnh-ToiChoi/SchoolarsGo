import { ChevronDownIcon } from '@heroicons/react/20/solid';
import { useId } from 'react';

import { getTurnMetricsView } from '~/pages/chat/helpers';

function MetricGroup({ group }) {
  const titleId = useId();

  return (
    <div role="group" aria-labelledby={titleId}>
      <p id={titleId} className="break-words font-semibold text-heading">
        {group.title}
      </p>
      <dl className="mt-1 flex flex-col gap-1">
        {group.rows.map((row) => (
          <div key={row.label} className="flex flex-wrap justify-between gap-x-3">
            <dt className="min-w-0 break-words text-fg-muted">{row.label}</dt>
            <dd className="ml-auto min-w-0 break-words text-right font-medium tabular-nums text-heading">{row.value}</dd>
          </div>
        ))}
      </dl>
      {group.note && <p className="mt-1 break-words text-fg-muted">{group.note}</p>}
    </div>
  );
}

/**
 * Số đo của một lượt đã xong, gập sẵn dưới câu trả lời; mở ra thấy từng nhóm kèm tên lớp đã đo, có nhóm thêm một dòng ghi chú cách đọc số.
 * Lượt không có số đo (tin cũ, sau khi tải lại trang, bản demo, server bản cũ) thì không hiện gì.
 */
export default function TurnMetrics({ metrics }) {
  const view = getTurnMetricsView(metrics);
  if (!view) return null;

  return (
    <details className="group mt-3 border-t border-line pt-1 text-label">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-control font-semibold text-fg-muted hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 break-words">{view.summary}</span>
        <ChevronDownIcon className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-3 pb-1">
        {view.groups.map((group) => (
          <MetricGroup key={group.title} group={group} />
        ))}
      </div>
    </details>
  );
}
