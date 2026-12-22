import test from 'node:test';
import assert from 'node:assert/strict';

import { applyChatEvent, createDraft } from '~/pages/chat/helpers/applyChatEvent';

const pickMode = ({ mode, basicReason }) => ({ mode, basicReason });

function replay(events) {
  return events.reduce((draft, [event, data]) => applyChatEvent(draft, event, data), createDraft());
}

test('lượt AI đầy đủ: chế độ, bước, chữ nối dần, nguồn, done', () => {
  const sources = [{ n: 1, title: 'Chevening', url: '/scholarships/chevening', kind: 'scholarship' }];
  const draft = replay([
    ['mode', 'ai'],
    ['queue', { position: 2 }],
    ['step', 'understand'],
    ['step', 'generate'],
    ['token', 'Xin '],
    ['token', 'chào [1]'],
    ['sources', sources],
    ['done', { conversationId: 'c1', intent: 'rag', messageId: 'm1' }],
  ]);

  assert.equal(draft.mode, 'ai');
  assert.equal(draft.step, 'generate');
  assert.equal(draft.queuePosition, null);
  assert.equal(draft.content, 'Xin chào [1]');
  assert.deepEqual(draft.sources, sources);
  assert.deepEqual(draft.done, { conversationId: 'c1', intent: 'rag', messageId: 'm1' });
});

test('mode: chuỗi (ai, bản cũ basic) hoặc object kèm lý do chế độ cơ bản', () => {
  assert.deepEqual(pickMode(replay([['mode', 'ai']])), { mode: 'ai', basicReason: null });
  assert.deepEqual(pickMode(replay([['mode', 'basic']])), { mode: 'basic', basicReason: null });
  assert.deepEqual(pickMode(replay([['mode', { mode: 'basic', reason: 'noConsent' }]])), { mode: 'basic', basicReason: 'noConsent' });
  assert.deepEqual(pickMode(replay([['mode', { mode: 'basic', reason: 7 }]])), { mode: 'basic', basicReason: null });
  assert.deepEqual(pickMode(replay([['mode', null]])), { mode: null, basicReason: null });
});

test('hàng đợi giữ vị trí tới khi có bước đầu tiên', () => {
  assert.equal(replay([['queue', { position: 3 }]]).queuePosition, 3);
  assert.equal(replay([['queue', { position: 3 }], ['step', 'understand']]).queuePosition, null);
});

test('lỗi giữa chừng giữ phần chữ đã nhận', () => {
  const draft = replay([['token', 'Một phần'], ['error', { code: 'CHATBOT_INTERNAL', message: 'Lỗi khi tạo câu trả lời' }]]);
  assert.equal(draft.content, 'Một phần');
  assert.deepEqual(draft.error, { code: 'CHATBOT_INTERNAL', message: 'Lỗi khi tạo câu trả lời' });
});

test('dữ liệu sai kiểu hoặc sự kiện lạ không làm hỏng bản nháp', () => {
  const draft = createDraft();
  assert.equal(applyChatEvent(draft, 'token', { text: 'x' }), draft);
  assert.equal(applyChatEvent(draft, 'ping', {}), draft);
  assert.deepEqual(applyChatEvent(draft, 'sources', null).sources, []);
  assert.deepEqual(applyChatEvent(draft, 'done', null).done, {});
});
