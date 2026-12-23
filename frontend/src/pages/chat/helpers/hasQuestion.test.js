import test from 'node:test';
import assert from 'node:assert/strict';

import { hasQuestion } from '~/pages/chat/helpers/hasQuestion';

test('nhận ra câu hỏi đã có: bản tạm trong cache hoặc bản server đã lưu', () => {
  assert.equal(hasQuestion([{ id: 'local-q-k1' }], 'k1'), true);
  assert.equal(hasQuestion([{ id: 'm1', client_message_id: 'k1' }], 'k1'), true);
});

test('câu hỏi khác, tin cũ không có khóa, hoặc không truyền khóa → chưa có', () => {
  assert.equal(hasQuestion([{ id: 'm1', client_message_id: null }, { id: 'local-q-k2' }], 'k1'), false);
  assert.equal(hasQuestion([{ id: 'm1' }], undefined), false);
  assert.equal(hasQuestion([], 'k1'), false);
});
