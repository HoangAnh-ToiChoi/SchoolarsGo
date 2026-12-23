/**
 * Gộp các lần gọi chồng nhau trong một tiến trình: cùng `key` mà lượt trước chưa xong thì dùng chung lượt đó.
 * Xong (kể cả lỗi) thì quên, lần gọi sau chạy lượt mới. Mỗi service giữ một bản riêng nên khóa không đụng nhau.
 */
function createSingleFlight() {
  const running = new Map();

  async function run(key, start) {
    const current = running.get(key);
    if (current) return current;

    const task = start();
    running.set(key, task);
    try {
      return await task;
    } finally {
      running.delete(key);
    }
  }

  return { run };
}

export { createSingleFlight };
