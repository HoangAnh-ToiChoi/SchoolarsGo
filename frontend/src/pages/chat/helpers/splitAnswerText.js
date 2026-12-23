import { splitBoldText } from './splitBoldText';

const CITATION = /(\[\d{1,2}\])/;

/**
 * Câu trả lời → các đoạn `{ text, bold, source }`. `source` là số của nguồn khi đoạn là "[n]" và có nguồn số đó
 * (bấm được để tới thẻ nguồn); số không có nguồn thì vẫn là chữ thường.
 */
export function splitAnswerText(text, sources = []) {
  const known = new Set(sources.map((source) => source.n));

  return splitBoldText(text).flatMap(({ text: part, bold }) =>
    part
      .split(CITATION)
      .filter(Boolean)
      .map((piece) => {
        const number = CITATION.test(piece) ? Number(piece.slice(1, -1)) : null;
        return { text: piece, bold, source: known.has(number) ? number : null };
      })
  );
}
