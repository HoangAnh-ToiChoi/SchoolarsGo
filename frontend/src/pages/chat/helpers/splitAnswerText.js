import { getAnswerLink } from './getAnswerLink';
import { splitBoldText } from './splitBoldText';

const CITATION = /^\[\d{1,2}\]$/;
// Dấu câu đứng sau link là của câu văn, không thuộc link. Ngoặc tròn chỉ thuộc link khi đủ cặp: ".../Award_(UK)" giữ cả,
// "(xem https://...)" thì ngoặc đóng là của câu
const PIECE = /(\[\d{1,2}\]|https?:\/\/(?:[^\s<>"'()[\]]|\([^\s<>"'()[\]]*\))*(?:[^\s<>"'()[\].,;:!?*]|\([^\s<>"'()[\]]*\)))/;

/**
 * Câu trả lời → các đoạn `{ text, bold, source, href }`.
 * - source: số của nguồn khi đoạn là "[n]" và có nguồn số đó (bấm được để tới thẻ nguồn), không thì null;
 * - href: link trang chính thức của một nguồn (mở tab mới), không thì null và link vẫn là chữ thường.
 */
export function splitAnswerText(text, sources = []) {
  const known = new Set(sources.map((source) => source.n));

  return splitBoldText(text).flatMap(({ text: part, bold }) =>
    part
      .split(PIECE)
      .filter(Boolean)
      .map((piece) => {
        const number = CITATION.test(piece) ? Number(piece.slice(1, -1)) : null;
        const link = PIECE.test(piece) ? getAnswerLink(piece, sources) : null;
        return { text: link?.text ?? piece, bold, source: known.has(number) ? number : null, href: link?.href ?? null };
      })
  );
}
