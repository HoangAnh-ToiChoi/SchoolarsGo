import { NEWS_FALLBACK_IMAGE } from '~/pages/news/constants';
import { safeUrl } from '~/utils/security';
import { formatNewsDate } from './splitFeaturedNews';

/** Phần dùng chung của thẻ tin thường và tin nổi bật: link an toàn, ảnh bìa, dòng "nguồn · ngày". */
export function toNewsView(item) {
  return {
    link: safeUrl(item?.link),
    imageSrc: safeUrl(item?.imageUrl) || NEWS_FALLBACK_IMAGE,
    metaLine: [item?.source, formatNewsDate(item?.pubDate)].filter(Boolean).join(' · '),
  };
}
