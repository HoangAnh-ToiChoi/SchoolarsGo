import { ChevronDownIcon } from '@heroicons/react/20/solid';

import SourceItem from '~/pages/chat/components/sourceItem';
import { groupSources } from '~/pages/chat/helpers';

const LIST_CLASS = 'mt-1.5 flex flex-col gap-3';

// Nguồn được trích [n] hiện đủ kèm nút; nguồn chỉ đọc mà không trích thì gập lại cho gọn
export default function SourceList({ sources, content, today, getSourceId }) {
  const { cited, others } = groupSources(sources, content);
  if (cited.length === 0) return null;

  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="text-label font-semibold text-fg-muted">Nguồn</p>
      <ol className={LIST_CLASS}>
        {cited.map((source) => (
          <SourceItem key={source.n} source={source} today={today} id={getSourceId(source.n)} withActions />
        ))}
      </ol>
      {others.length > 0 && (
        <details className="group mt-2">
          <summary className="flex min-h-control cursor-pointer list-none items-center gap-1 rounded-control text-label font-semibold text-fg-muted hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
            Nguồn khác đã đọc ({others.length})
            <ChevronDownIcon className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <ol className={LIST_CLASS}>
            {others.map((source) => (
              <SourceItem key={source.n} source={source} today={today} />
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
