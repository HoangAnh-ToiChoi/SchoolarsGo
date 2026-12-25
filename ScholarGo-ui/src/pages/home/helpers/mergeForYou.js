/** Học bổng hợp nhất đứng đầu, rồi tới danh sách thường bỏ các học bổng đã có ở phần đầu. */
export function mergeForYou(forYouItems = [], listItems = []) {
  const pickedIds = new Set(forYouItems.map((item) => item.id));
  const rest = listItems.filter((item) => !pickedIds.has(item.id));
  return [...forYouItems, ...rest];
}
