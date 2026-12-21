import { Badge } from '~/components/ui/badge';
import { NEWS_FALLBACK_IMAGE } from '~/pages/news/constants';
import { formatNewsDate } from '~/pages/news/helpers';
import { safeUrl } from '~/utils/security';

// Thẻ bài viết trong lưới Tin tức UI 2.0: bo 20px, ảnh cover, nhãn, tiêu đề, meta nguồn · ngày.
export default function NewsCard({ item }) {
  const link = safeUrl(item?.link);
  const imageSrc = safeUrl(item?.imageUrl) || NEWS_FALLBACK_IMAGE;
  const dateText = formatNewsDate(item?.pubDate);
  const metaLine = [item?.source, dateText].filter(Boolean).join(' · ');

  const card = (
    <article className="group flex h-full flex-col overflow-hidden rounded-tile border border-line bg-surface shadow-tile transition-[box-shadow,border-color] duration-200 hover:border-line-strong hover:shadow-tile-hover">
      <div className="relative h-44 overflow-hidden bg-canvas">
        <img
          src={imageSrc}
          alt={item.title}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          onError={(e) => { e.currentTarget.src = NEWS_FALLBACK_IMAGE; }}
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        {item.category && (
          <div className="mb-2.5">
            <Badge variant="neutral">{item.category}</Badge>
          </div>
        )}
        <h3 className="line-clamp-2 break-words text-card-title text-heading transition-colors group-hover:text-brand-600">
          {item.title}
        </h3>
        {item.description && (
          <p className="mt-2 line-clamp-2 text-ui text-fg-muted">{item.description}</p>
        )}
        <div className="min-h-4 flex-1" />
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line-soft pt-3 text-label text-fg-muted">
          <span className="truncate">{metaLine || 'Tin tức'}</span>
          {link && <span className="shrink-0 font-semibold text-brand-600">Đọc →</span>}
        </div>
      </div>
    </article>
  );

  if (!link) return card;

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="flex rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      {card}
    </a>
  );
}
