import test from 'node:test';
import assert from 'node:assert/strict';

import { parseSseBlock, readSseStream, splitSseBuffer } from '~/services/sse';

function streamOf(chunks) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
}

async function collect(stream) {
  const events = [];
  for await (const event of readSseStream(stream)) events.push(event);
  return events;
}

test('parseSseBlock đọc tên sự kiện và data JSON', () => {
  assert.deepEqual(parseSseBlock('event: step\ndata: "retrieve"'), { event: 'step', data: 'retrieve' });
  assert.deepEqual(parseSseBlock('event: queue\r\ndata: {"position":2}'), { event: 'queue', data: { position: 2 } });
});

test('parseSseBlock bỏ khối thiếu event, thiếu data hoặc data hỏng', () => {
  assert.equal(parseSseBlock('data: "x"'), null);
  assert.equal(parseSseBlock('event: token'), null);
  assert.equal(parseSseBlock('event: token\ndata: {hỏng'), null);
  assert.equal(parseSseBlock(': keep-alive'), null);
});

test('splitSseBuffer giữ lại phần sự kiện chưa trọn', () => {
  const { events, rest } = splitSseBuffer('event: mode\ndata: "ai"\n\nevent: tok');
  assert.deepEqual(events, [{ event: 'mode', data: 'ai' }]);
  assert.equal(rest, 'event: tok');
});

test('readSseStream ghép sự kiện bị cắt giữa chunk, kể cả giữa ký tự có dấu', async () => {
  const text = 'event: token\ndata: "Học bổng"\n\nevent: done\ndata: {"conversationId":"c1"}\n\n';
  const bytes = new TextEncoder().encode(text);
  const cut = text.indexOf('ọ') + 1; // cắt giữa 3 byte UTF-8 của "ọ"
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, cut));
      controller.enqueue(bytes.slice(cut));
      controller.close();
    },
  });

  assert.deepEqual(await collect(stream), [
    { event: 'token', data: 'Học bổng' },
    { event: 'done', data: { conversationId: 'c1' } },
  ]);
});

test('readSseStream vẫn nhận sự kiện cuối thiếu dòng trống kết thúc', async () => {
  const events = await collect(streamOf(['event: mode\ndata: "basic"\n\n', 'event: token\ndata: "Xin chào"']));
  assert.deepEqual(events, [{ event: 'mode', data: 'basic' }, { event: 'token', data: 'Xin chào' }]);
});
