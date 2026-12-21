import test from 'node:test';
import assert from 'node:assert/strict';

import { appendTurnMessages } from '~/pages/chat/helpers/appendTurnMessages';

const now = new Date('2026-12-21T10:00:00Z');
const draft = { mode: 'ai', content: 'Trả lời [1]', sources: [{ n: 1 }], error: null, done: { messageId: 'm2' } };

test('hội thoại mới: dựng vỏ hội thoại + 2 tin', () => {
  const result = appendTurnMessages(undefined, { conversationId: 'c1', scholarshipId: 's1', question: 'Hỏi gì?', draft, now });

  assert.equal(result.id, 'c1');
  assert.equal(result.title, 'Hỏi gì?');
  assert.equal(result.scholarship_id, 's1');
  assert.deepEqual(result.messages.map((m) => [m.role, m.content]), [['user', 'Hỏi gì?'], ['assistant', 'Trả lời [1]']]);
  assert.equal(result.messages[1].id, 'm2');
  assert.deepEqual(result.messages[1].sources, [{ n: 1 }]);
});

test('hội thoại cũ: nối sau tin đã có, giữ thông tin hội thoại', () => {
  const previous = { id: 'c1', title: 'Cũ', scholarship_id: null, messages: [{ id: 'm0', role: 'user', content: 'a' }] };
  const result = appendTurnMessages(previous, { conversationId: 'c1', question: 'b', draft, now });

  assert.equal(result.title, 'Cũ');
  assert.deepEqual(result.messages.map((m) => m.id), ['m0', 'local-m2', 'm2']);
});

test('lượt có lỗi giữa chừng được đánh dấu chưa trọn', () => {
  const failed = { ...draft, error: { code: 'CHATBOT_OFFLINE' }, done: null };
  const result = appendTurnMessages(undefined, { conversationId: 'c1', question: 'x', draft: failed, now });
  assert.equal(result.messages[1].incomplete, true);
  assert.ok(result.messages[1].id.startsWith('local-reply-'));
});
