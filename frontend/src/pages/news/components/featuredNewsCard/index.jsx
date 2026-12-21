import { Badge } from '~/components/ui/badge';
import { NEWS_FALLBACK_IMAGE } from '~/pages/news/constants';
import { formatNewsDate } from '~/pages/news/helpers';
import { safeUrl } from '~/utils/security';

// Bài nổi bật cỡ lớn ở đầu trang Tin tức UI 2.0 (ảnh + nhãn + tiêu đề + tóm tắt 2 dòng + "Đọc bài →" đỏ).
export default function FeaturedNewsCard({ item }) {
  const link = safeUrl(item?.link);
  const imageSrc = safeUrl(item?.imageUrl) || NEWS_FALLBACK_IMAGE;
  const dateText = formatNewsDate(item?.pubDate);
  const metaLine = [item?.source, dateText].filter(Boolean).join(' · ');

  const content = (
    <article className="group grid overflow-hidden rounded-tile border border-line bg-surface shadow-tile transition-[box-shadow,border-color] duration-200 hover:border-line-strong hover:shadow-tile-hover lg:grid-cols-2">
      <div className="relative h-56 overflow-hidden bg-canvas lg:h-full">
        <img
          src={imageSrc}
          alt={item.title}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          onError={(e) => { e.currentTarget.src = NEWS_FALLBACK_IMAGE; }}
        />
      </div>

      <div className="flex flex-col justify-between p-6 sm:p-7">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="abroad">Nổi bật</Badge>
            {item.category && <Badge variant="neutral">{item.category}</Badge>}
          </div>
          <h2 className="mt-4 break-words text-page-title text-heading transition-colors group-hover:text-brand-600">
            {item.title}
          </h2>
          {item.description && (
            <p className="mt-3 line-clamp-3 text-ui-lg text-fg-secondary">{item.description}</p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-4">
          <span className="text-label font-medium text-fg-muted">{metaLine || 'Tin tức học bổng'}</span>
          {link && (
            <span className="text-ui font-semibold text-brand-600 transition-colors group-hover:text-brand-700">
              Đọc bài →
            </span>
          )}
        </div>
      </div>
    </article>
  );

  if (!link) return content;

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      {content}
    </a>
  );
}
