import { countryFromSlug } from './countries.js';

/**
 * BƯỚC 1 (tiếp) — Đổi một bài WordPress (có HTML) thành `post` (chữ thuần). wordpress.js gọi cho từng bài.
 *
 * Dạng `post` mà mọi bước sau dùng:
 *   { sourceName, priority, externalId, title, link, publishedAt, modifiedAt, excerpt, contentText, categories, signals }
 * `signals` là gợi ý suy từ chuyên mục của trang, ví dụ "region:southeastAsia", "degree:Master", "country:Japan".
 */
function toPost(wpPost, source) {
  const categories = (wpPost.class_list || []).filter((c) => c.startsWith('category-')).map((c) => c.slice('category-'.length));
  const excerpt = renderedText(wpPost.excerpt).replace(/\s*\[…\]|\s*\[\.\.\.\]|\s*Read more.*$/i, '').trim();

  return {
    sourceName: source.name,
    priority: source.priority,
    externalId: String(wpPost.id),
    title: renderedText(wpPost.title).replace(/\s+/g, ' ').trim(),
    link: wpPost.link,
    publishedAt: gmtDate(wpPost.date_gmt || wpPost.date),
    modifiedAt: gmtDate(wpPost.modified_gmt || wpPost.date_gmt || wpPost.date),
    excerpt,
    contentText: renderedText(wpPost.content),
    categories,
    signals: signalsFromCategories(categories),
  };
}

/** Trường `{ rendered: "<p>…</p>" }` của WordPress → chữ thuần (thiếu trường thì chuỗi rỗng). */
function renderedText(field) {
  return stripHtml(field?.rendered || '');
}

/** "2026-11-24T10:00:00" (giờ GMT, WordPress không ghi múi giờ) → Date. */
function gmtDate(text) {
  return new Date(`${text}Z`);
}

/* ───────────── Chuyên mục → gợi ý ───────────── */

// Slug chuyên mục → vùng. Thứ tự quan trọng: Đông Nam Á phải xét trước "Asia" chung chung.
const REGION_BY_SLUG = [
  [/south-?east/, 'southeastAsia'],
  [/east-asian|east-asia/, 'eastAsia'],
  [/south-asian|south-asia/, 'southAsia'],
  [/^asians?-|^asia-|^asia$|-asia-|-asians-/, 'asia'],
  [/african|^africa/, 'africa'],
  [/latin-americ|caribbean/, 'latinAmerica'],
  [/east-europe|^europe-|-europe-/, 'europe'],
  [/middle-east|arab/, 'middleEast'],
  [/pacific/, 'pacific'],
];

const DEGREE_BY_SLUG = [
  [/^masters?(-|$)|postgraduate/, 'Master'],
  [/^phd(-|$)|doctoral/, 'PhD'],
  [/undergraduate|^bachelors?(-|$)/, 'Bachelor'],
];

/** "southeast-asians-scholarships" → "region:southeastAsia"; "masters-scholarships" → "degree:Master"… */
function signalsFromCategories(slugs) {
  const signals = new Set();
  for (const slug of slugs) {
    const region = REGION_BY_SLUG.find(([pattern]) => pattern.test(slug));
    if (region) signals.add(`region:${region[1]}`);
    for (const [pattern, degree] of DEGREE_BY_SLUG) {
      if (pattern.test(slug)) signals.add(`degree:${degree}`);
    }
    // Chỉ tin slug dạng "uk-scholarships" (quy ước của scholars4dev). Slug trần như "usa" có thể là vùng đủ điều kiện.
    if (/-scholarships?$/.test(slug)) {
      const country = countryFromSlug(slug.replace(/-scholarships?$/, ''));
      if (country) signals.add(`country:${country}`);
    }
  }
  return [...signals];
}

/* ───────────── Bỏ HTML ───────────── */

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '-', mdash: '-', hellip: '...', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"',
};

function fromCodePoint(code) {
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

// &eacute; &ouml; &ccedil;… = chữ cái + dấu, ghép lại bằng Unicode
const ACCENTS = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', ring: '\u030a', cedil: '\u0327', caron: '\u030c' };

/** Đổi &amp; &#8211; ... thành ký tự thật, rồi chuẩn hoá dấu nháy và gạch ngang "kiểu đẹp". */
function decodeEntities(input = '') {
  return String(input)
    .replace(/&#(\d+);/g, (_, n) => fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z])(acute|grave|circ|tilde|uml|ring|cedil|caron);/gi, (_, letter, accent) => `${letter}${ACCENTS[accent.toLowerCase()]}`.normalize('NFC'))
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u00a0/g, ' ');
}

const HIDDEN_BLOCK = /<(script|style)\b|<!--/gi;

/** Bỏ script, style, ghi chú HTML. Quét một lượt từ trái sang: regex lười trên cả chuỗi chạy rất lâu khi thẻ mở lặp nhiều lần. */
function removeHiddenBlocks(html) {
  let output = '';
  let position = 0;
  for (const open of html.matchAll(HIDDEN_BLOCK)) {
    if (open.index < position) continue;
    const close = open[1] ? new RegExp(`</${open[1]}\\s*>`, 'gi') : /-->/g;
    close.lastIndex = open.index;
    const end = close.exec(html);
    if (!end) break;
    output += `${html.slice(position, open.index)} `;
    position = close.lastIndex;
  }
  return output + html.slice(position);
}

/** HTML → chữ thuần, giữ xuống dòng giữa các khối để còn đọc được "Nhãn:\nGiá trị". */
function stripHtml(html = '') {
  const visible = removeHiddenBlocks(String(html).replace(/\r\n?/g, '\n'));
  const withBreaks = visible
    .replace(/<br\s*\/?>|<\/(p|li|h[1-6]|div|tr|ul|ol)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[/!a-z][^<>]*>/gi, '');
  return decodeEntities(withBreaks)
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export { toPost, signalsFromCategories };
