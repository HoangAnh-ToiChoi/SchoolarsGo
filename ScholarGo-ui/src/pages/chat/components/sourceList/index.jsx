import { ChevronDownIcon } from '@heroicons/react/20/solid';

import SourceItem from '~/pages/chat/components/sourceItem';
import { groupSources } from '~/pages/chat/helpers';

const BLOCK_CLASS = 'mt-3 border-t border-line pt-3';
const HEADING_CLASS = 'text-label font-semibold text-fg-muted';
// Dòng tiêu đề của mỗi thẻ đã cao 44px (sourceItem) nên khoảng cách giữa các thẻ chỉ cần nhỏ
const LIST_CLASS = 'flex flex-col gap-1';

// Thẻ hiện đủ kèm nút Lưu, Trang chính thức; `id` để số [n] trong câu trả lời cuộn tới
function SourceCards({ sources, today, getSourceId }) {
  return (
    <ol className={LIST_CLASS}>
      {sources.map((source) => (
        <SourceItem key={source.n} source={source} today={today} id={getSourceId(source.n)} withActions />
      ))}
    </ol>
  );
}

// Nguồn được trích [n] hiện đủ kèm nút; nguồn chỉ đọc mà không trích thì gập lại cho gọn
export default function SourceList({ sources, content, today, getSourceId }) {
  const { cited, others, uncited } = groupSources(sources, content);

  // Câu trả lời không trích thẻ nào: thẻ vẫn hiện đủ để người đọc tự kiểm tra, nhưng không gọi là "Nguồn" của câu trả lời
  if (uncited.length > 0) {
    return (
      <div className={BLOCK_CLASS}>
        <p className={HEADING_CLASS}>Tài liệu liên quan</p>
        <p className="mt-0.5 text-label text-soon-fg">Câu trả lời không ghi rõ lấy từ tài liệu nào. Bạn nên kiểm tra lại ở trang chính thức.</p>
        <SourceCards sources={uncited} today={today} getSourceId={getSourceId} />
      </div>
    );
  }
  if (cited.length === 0) return null;

  return (
    <div className={BLOCK_CLASS}>
      <p className={HEADING_CLASS}>Nguồn</p>
      <SourceCards sources={cited} today={today} getSourceId={getSourceId} />
      {others.length > 0 && (
        <details className="group mt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-control text-label font-semibold text-fg-muted hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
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
