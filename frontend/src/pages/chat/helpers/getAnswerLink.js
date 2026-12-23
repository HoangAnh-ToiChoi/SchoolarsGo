import { safeUrl } from '~/utils/security';

function getSite(url) {
  const safe = safeUrl(url);
  return safe ? new URL(safe).hostname.replace(/^www\./, '') : '';
}

/**
 * Link trong câu trả lời → `{ text, href }` để bấm được, `text` là tên trang cho gọn. Chỉ nhận trang của một nguồn trong
 * lượt đó: chữ trả lời do model viết, link lạ có thể do trang nguồn chèn vào. Không khớp nguồn nào thì null.
 */
export function getAnswerLink(url, sources) {
  const site = getSite(url);
  const known = sources.some((source) => [source.officialUrl, source.url].some((link) => getSite(link) === site));
  return site && known ? { text: site, href: safeUrl(url) } : null;
}
