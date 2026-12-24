/**
 * Chia thẻ nguồn theo việc câu trả lời có trích số [n] của thẻ đó không. Mỗi thẻ nằm ở đúng một nhóm:
 * - `cited`: được trích, hiện dưới "Nguồn";
 * - `others`: không được trích trong khi thẻ khác được trích, gập lại dưới "Nguồn khác đã đọc";
 * - `uncited`: câu trả lời không trích thẻ nào (không ghi [n], hoặc chỉ ghi số không có thẻ như [7] khi có một nguồn).
 *   Mọi thẻ về nhóm này chứ không về `cited`: giao diện vẫn hiện đủ, nhưng không được gọi là "Nguồn" của câu trả lời.
 */
export function groupSources(sources, content) {
  const list = sources ?? [];
  const cited = list.filter((source) => (content ?? '').includes(`[${source.n}]`));
  if (cited.length === 0) return { cited: [], others: [], uncited: list };
  return { cited, others: list.filter((source) => !cited.includes(source)), uncited: [] };
}
