// Đọc Server-Sent Events từ body của fetch (POST /chatAi/messages). EventSource không gửi được POST nên tự đọc stream.
// Định dạng mỗi khối: "event: <tên>\ndata: <JSON>\n\n" (ScholarGo-api/src/utils/chat/sse.js, contracts/chat/sse.*.txt).
// Nằm cạnh chatAi.service.js vì chỉ service đó dùng (R11); có nơi thứ hai dùng thì chuyển sang utils/

const BLOCK_SEPARATOR = /\r?\n\r?\n/;

/** Một khối SSE → { event, data }. Thiếu event / data hoặc data không phải JSON → null (bỏ qua khối). */
export function parseSseBlock(block) {
  const lines = block.split(/\r?\n/);
  const eventLine = lines.find((line) => line.startsWith('event:'));
  const dataLines = lines.filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim());
  if (!eventLine || dataLines.length === 0) return null;

  try {
    return { event: eventLine.slice(6).trim(), data: JSON.parse(dataLines.join('\n')) };
  } catch {
    return null;
  }
}

/** Tách phần văn bản đã nhận thành các sự kiện trọn vẹn + phần dở dang chờ chunk sau. */
export function splitSseBuffer(buffer) {
  const blocks = buffer.split(BLOCK_SEPARATOR);
  const rest = blocks.pop();
  return { events: blocks.map(parseSseBlock).filter(Boolean), rest };
}

/** Đọc ReadableStream thành từng sự kiện; chunk mạng cắt giữa sự kiện (hay giữa ký tự UTF-8) vẫn ghép đúng. */
export async function* readSseStream(stream) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const { events, rest } = splitSseBuffer(done ? `${buffer}\n\n` : buffer);
      buffer = rest;
      yield* events;
      if (done) return;
    }
  } finally {
    reader.releaseLock();
  }
}
