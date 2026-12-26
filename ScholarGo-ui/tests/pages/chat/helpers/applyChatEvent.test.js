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

test('metrics: giữ nguyên object server gửi; không phải object thì bỏ', () => {
  const metrics = { mode: 'ai', reason: null, serverMs: 3120, basicMs: null, chatbot: null };
  assert.equal(replay([['metrics', metrics]]).metrics, metrics);
  assert.equal(replay([['metrics', metrics], ['metrics', 'x']]).metrics, null);
  assert.equal(replay([['metrics', [metrics]]]).metrics, null);
  assert.equal(replay([['metrics', null]]).metrics, null);
  assert.equal(createDraft().metrics, null);
});

test('clientMs: chữ đầu tiên nhìn thấy được và lúc done, theo số ms hook truyền vào', () => {
  const steps = [
    ['mode', 'ai', 5],
    ['step', 'understand', 40],
    ['token', '\n', 900],
    ['token', 'Xin ', 1200.5],
    ['token', 'chào', 1300],
    ['sources', [], 1400],
    ['done', { messageId: 'm1' }, 1500.25],
  ];
  const draft = steps.reduce((current, [event, data, elapsedMs]) => applyChatEvent(current, event, data, elapsedMs), createDraft());

  assert.deepEqual(draft.clientMs, { firstToken: 1200.5, total: 1500.25 });
});

test('clientMs: không truyền số ms hoặc số sai → để null, không tự điền 0', () => {
  assert.deepEqual(createDraft().clientMs, { firstToken: null, total: null });
  assert.deepEqual(replay([['token', 'Chào'], ['done', {}]]).clientMs, { firstToken: null, total: null });

  const bad = [NaN, -1, Infinity, '12', null].map((elapsedMs) => {
    const withText = applyChatEvent(createDraft(), 'token', 'Chào', elapsedMs);
    return applyChatEvent(withText, 'done', {}, elapsedMs).clientMs;
  });
  bad.forEach((clientMs) => assert.deepEqual(clientMs, { firstToken: null, total: null }));
});

test('clientMs: chữ đầu tiên không có số ms thì token sau không được nhận thay', () => {
  const first = applyChatEvent(createDraft(), 'token', 'Chào');
  const later = applyChatEvent(first, 'token', ' bạn', 800);

  assert.equal(later.clientMs.firstToken, null);
});

test('chế độ cơ bản: cả câu trả lời về trong một token, mốc chữ đầu tiên là lúc đó', () => {
  const draft = applyChatEvent(createDraft(), 'token', 'Danh sách học bổng', 95);
  assert.equal(draft.clientMs.firstToken, 95);
});
