import { formatDate } from '~/utils/format';

// Tách bài đầu tiên thành bài nổi bật cỡ lớn và phần còn lại cho lưới thẻ (UI 2.0).
export function splitFeaturedNews(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { featured: null, rest: [] };
  }
  const [featured, ...rest] = items;
  return { featured, rest };
}

export function formatNewsDate(dateStr) {
  if (!dateStr) return '';
  const formatted = formatDate(dateStr);
  return formatted === '—' ? '' : formatted;
}
