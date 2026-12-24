/**
 * Tách nguồn được trích trong câu trả lời ([n]) khỏi nguồn chỉ được đọc. Câu trả lời không trích số nào thì coi như
 * mọi nguồn đều liên quan, không giấu nguồn nào.
 */
export function groupSources(sources, content) {
  const list = sources ?? [];
  const cited = list.filter((source) => (content ?? '').includes(`[${source.n}]`));
  if (cited.length === 0) return { cited: list, others: [] };
  return { cited, others: list.filter((source) => !cited.includes(source)) };
}
