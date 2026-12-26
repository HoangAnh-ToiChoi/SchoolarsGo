import test from 'node:test';
import assert from 'node:assert/strict';

import { addTurnMetrics } from '~/pages/chat/helpers/addTurnMetrics';

const METRICS = { mode: 'ai', reason: null, serverMs: 3120, basicMs: null, sources: 2, chatbot: null };
const CLIENT_MS = { firstToken: 2950.5, total: 3180 };

function toDraft(extra) {
  return { metrics: METRICS, clientMs: CLIENT_MS, done: { conversationId: 'c1', intent: 'rag', messageId: 'm2' }, ...extra };
}

test('lượt có số đo: thêm theo id tin trả lời, kèm intent và số trình duyệt đo, không sửa kho cũ', () => {
  const store = Object.freeze({ m1: { mode: 'basic' } });
  const next = addTurnMetrics(store, toDraft());

  assert.deepEqual(next, { m1: { mode: 'basic' }, m2: { ...METRICS, intent: 'rag', clientMs: CLIENT_MS } });
  assert.deepEqual(store, { m1: { mode: 'basic' } });
});

test('kho chưa có (lượt đầu của phiên) → tạo kho mới', () => {
  assert.deepEqual(Object.keys(addTurnMetrics(undefined, toDraft())), ['m2']);
});

test('không có số đo hoặc chưa có id tin đã lưu → trả nguyên kho', () => {
  const store = { m1: { mode: 'ai' } };

  assert.equal(addTurnMetrics(store, toDraft({ metrics: null })), store);
  assert.equal(addTurnMetrics(store, toDraft({ done: { conversationId: 'c1', intent: null, messageId: null } })), store);
  assert.equal(addTurnMetrics(store, toDraft({ done: null })), store);
  assert.equal(addTurnMetrics(store, null), store);
});

test('done không có intent → intent null, không tự đoán', () => {
  const next = addTurnMetrics({}, toDraft({ done: { messageId: 'm3' } }));
  assert.equal(next.m3.intent, null);
});
