/** Chia danh sách thành các lô tối đa `size` phần tử, giữ nguyên thứ tự. Danh sách rỗng → không có lô nào. */
function chunk(items, size) {
  const parts = [];
  for (let start = 0; start < items.length; start += size) {
    parts.push(items.slice(start, start + size));
  }

  return parts;
}

export { chunk };
