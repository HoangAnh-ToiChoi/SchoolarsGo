import { SHARED_SITES } from '~/pages/chat/constants';
import { safeUrl } from '~/utils/security';

function parseUrl(url) {
  const safe = safeUrl(url);
  return safe ? new URL(safe) : null;
}

function getSite(url) {
  return url?.hostname.replace(/^www\./, '') ?? '';
}

function isShared(site) {
  return SHARED_SITES.some((shared) => site === shared || site.endsWith(`.${shared}`));
}

// Trên trang dùng chung, tên miền không nói lên ai là chủ: phải đúng trang nguồn hoặc trang con của nó
function isSamePage(url, source) {
  const path = url.pathname.replace(/\/$/, '');
  const sourcePath = source.pathname.replace(/\/$/, '');
  if (path === sourcePath) return url.search === source.search;
  return sourcePath !== '' && source.search === '' && path.startsWith(`${sourcePath}/`);
}

/**
 * Link trong câu trả lời → `{ text, href }` để bấm được, `text` là tên trang cho gọn. Chỉ nhận trang của một nguồn trong
 * lượt đó: chữ trả lời do model viết, link lạ có thể do trang nguồn chèn vào. Không khớp nguồn nào thì null.
 */
export function getAnswerLink(url, sources) {
  const link = parseUrl(url);
  const site = getSite(link);
  if (!site) return null;

  const known = sources
    .flatMap((source) => [source.officialUrl, source.url])
    .map(parseUrl)
    .some((source) => getSite(source) === site && (!isShared(site) || isSamePage(link, source)));
  return known ? { text: site, href: link.href } : null;
}
