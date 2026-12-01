/** Chia mảng thành các lô tối đa `size` phần tử. */
function chunk(items, size) {
  const chunks = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

export { chunk };
