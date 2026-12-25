import { splitAnswerText } from './splitAnswerText';

/**
 * Chia thẻ nguồn theo việc câu trả lời có trích số [n] của thẻ đó không. Mỗi thẻ nằm ở đúng một nhóm:
 * - `cited`: được trích, hiện dưới "Nguồn";
 * - `others`: không được trích trong khi thẻ khác được trích, gập lại dưới "Nguồn khác đã đọc";
 * - `uncited`: câu trả lời không trích thẻ nào (không ghi [n], hoặc chỉ ghi số không có thẻ như [7] khi có một nguồn).
 *   Mọi thẻ về nhóm này chứ không về `cited`: giao diện vẫn hiện đủ, nhưng không được gọi là "Nguồn" của câu trả lời.
 * "Được trích" lấy từ splitAnswerText, nơi duy nhất đọc số trích dẫn: thẻ là nguồn đúng khi câu trả lời hiện số [n] bấm được
 * của nó ("[01]" cũng là thẻ 1), nên tiêu đề nhóm thẻ không lệch với chữ trong câu trả lời.
 */
export function groupSources(sources, content) {
  const list = sources ?? [];
  const pieces = splitAnswerText(content ?? '', list);
  const numbers = new Set(pieces.map((piece) => piece.source).filter((number) => number !== null));
  const cited = list.filter((source) => numbers.has(source.n));
  if (cited.length === 0) return { cited: [], others: [], uncited: list };
  return { cited, others: list.filter((source) => !cited.includes(source)), uncited: [] };
}
