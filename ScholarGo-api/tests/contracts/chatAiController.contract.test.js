import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

const serviceRef = mockService(srcUrl('services/chat/chatAi.service.js'));
const turnRef = mockService(srcUrl('services/chat/chatAiTurn.service.js'));
const { default: chatAiController } = await import('~/controllers/chat/chatAi.controller.js');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Vừa đủ cho utils/chat/sse.js openSse: đặt header, ghi, đóng
function fakeRes() {
  const res = { writableEnded: false, destroyed: false, statusCode: null };
  res.status = code => Object.assign(res, { statusCode: code });
  res.set = () => res;
  res.flushHeaders = () => undefined;
  res.on = () => res;
  res.write = () => true;
  res.end = () => Object.assign(res, { writableEnded: true });
  return res;
}

test('sendMessage: mốc tính serverMs lấy lúc nhận request, trước phần chuẩn bị lượt, rồi đưa cho chatAiTurn.run', async () => {
  let preparedAt;
  let received;
  serviceRef.current = {
    startTurn: async (userId, body) => {
      await sleep(20);
      preparedAt = performance.now();
      return { userId, ...body };
    },
  };
  turnRef.current = {
    run: async (turn, stream, options) => {
      received = { turn, stream, options };
    },
  };
  const res = fakeRes();
  const before = performance.now();

  await chatAiController.sendMessage({ user: { id: 'u1' }, body: { message: 'x' } }, res);

  assert.deepEqual(received.turn, { userId: 'u1', message: 'x' });
  assert.equal(typeof received.stream.send, 'function');
  const { startedAt } = received.options;
  assert.ok(startedAt >= before, 'mốc không được lấy trước khi request tới');
  // startTurn giả chờ 20 ms (đồng hồ hẹn giờ có thể báo sớm vài ms): mốc phải nằm trước quãng chờ đó
  assert.ok(preparedAt - startedAt >= 15, `mốc lấy sau phần chuẩn bị lượt (${preparedAt - startedAt} ms)`);
  assert.deepEqual([res.statusCode, res.writableEnded], [200, true]);
});

test('sendMessage: startTurn ném lỗi (vd. lượt trước chưa xong) → không mở SSE, lỗi đi tiếp tới errorHandle', async () => {
  serviceRef.current = {
    startTurn: async () => {
      throw new Error('TURN_IN_PROGRESS');
    },
  };
  turnRef.current = { run: async () => assert.fail('không được chạy lượt') };
  const res = fakeRes();

  await assert.rejects(chatAiController.sendMessage({ user: { id: 'u1' }, body: {} }, res), /TURN_IN_PROGRESS/);
  assert.equal(res.statusCode, null);
});
