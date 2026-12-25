import { COUNTRY_LABELS, labelOf } from '~/utils/scholarship';

// Dữ liệu kéo về có lúc cắt nhầm một đoạn mô tả vào provider ("s: Eligible…", "al Psychology (53580)",
// "The scholarship supports research visits at"). Nhận ra đoạn rác thì không hiện.
const TRAILING_FUNCTION_WORD = /\s(at|of|for|the|and|in|to|by|with|from|a|an)$/i;
const NUMBER_IN_PARENS = /\(\d+\)/;

function isCleanProvider(provider) {
  const text = provider?.trim();
  if (!text) return false;
  const startsWithCapital = text[0] === text[0].toUpperCase() && text[0] !== text[0].toLowerCase();
  if (!startsWithCapital) return false;

  return !text.includes(':') && !TRAILING_FUNCTION_WORD.test(text) && !NUMBER_IN_PARENS.test(text);
}

// Dòng phụ dưới tên học bổng: nhà tài trợ / trường; không có thì quốc gia; không có gì thì null (bỏ dòng)
export function getCardSubtitle(scholarship) {
  if (isCleanProvider(scholarship.provider)) return scholarship.provider.trim();
  if (scholarship.country) return labelOf(COUNTRY_LABELS, scholarship.country);
  return null;
}
