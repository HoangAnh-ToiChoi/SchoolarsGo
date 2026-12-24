// Server-Sent Events: ghi cho FE (/chatAi/messages) và đọc từ chatbot trên laptop. Định dạng như contracts/chat/sse.*.txt

const SSE_HEADERS = Object.freeze({
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  // Proxy (nginx, Railway) không gom sự kiện lại rồi mới gửi
  'X-Accel-Buffering': 'no',
});

function formatSse(event, data) {
  const json = JSON.stringify(data);
  return `event: ${event}\ndata: ${json}\n\n`;
}

/** Mở luồng SSE trên `res`. `signal` hủy khi người dùng đóng kết nối; ghi sau khi đóng thì bỏ qua. */
function openSse(res) {
  res.status(200).set(SSE_HEADERS);
  res.flushHeaders();

  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const isOpen = () => !res.writableEnded && !res.destroyed;

  return {
    signal: controller.signal,
    send(event, data) {
      if (isOpen()) res.write(formatSse(event, data));
    },
    end() {
      if (isOpen()) res.end();
    },
  };
}

// Một khối "event: x\ndata: {...}" → { event, data }. data không phải JSON thì bỏ khối
function parseBlock(block) {
  const lines = block.split(/\r?\n/);
  const eventLine = lines.find(line => line.startsWith('event:'));
  const dataLines = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trim());
  if (!eventLine || dataLines.length === 0) return null;

  try {
    return { event: eventLine.slice(6).trim(), data: JSON.parse(dataLines.join('\n')) };
  } catch {
    return null;
  }
}

/** Đọc body stream (ReadableStream của fetch) thành từng sự kiện; chunk mạng cắt giữa sự kiện vẫn ghép đúng. */
async function* readSse(body) {
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop();
    const events = blocks.map(parseBlock).filter(Boolean);
    yield* events;
  }
}

export { formatSse, openSse, readSse };
