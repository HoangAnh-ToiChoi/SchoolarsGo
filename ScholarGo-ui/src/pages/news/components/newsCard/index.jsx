import { Badge } from '~/components/ui/badge';
import NewsImage from '~/pages/news/components/newsImage';
import NewsLink from '~/pages/news/components/newsLink';
import { toNewsView } from '~/pages/news/helpers';

// Thẻ bài viết trong lưới Tin tức UI 2.0: bo 20px, ảnh cover, nhãn, tiêu đề, meta nguồn · ngày.
export default function NewsCard({ item }) {
  const { link, imageSrc, metaLine } = toNewsView(item);

  return (
    <NewsLink href={link} className="flex">
      <article className="group flex h-full w-full flex-col overflow-hidden rounded-tile border border-line bg-surface shadow-tile transition-[box-shadow,border-color] duration-200 hover:border-line-strong hover:shadow-tile-hover">
        <div className="relative h-44 overflow-hidden bg-canvas">
          <NewsImage src={imageSrc} alt={item.title} />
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
    </NewsLink>
  );
}
