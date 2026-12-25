import { NEWS_FALLBACK_IMAGE } from '~/pages/news/constants';

// Ảnh bìa tin, tải lỗi thì thay bằng ảnh dự phòng
export default function NewsImage({ src, alt }) {
  return (
    <img
      src={src}
      alt={alt}
      className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
      onError={(e) => { e.currentTarget.src = NEWS_FALLBACK_IMAGE; }}
    />
  );
}
