import test from 'node:test';
import assert from 'node:assert/strict';

import { canLoadConversation } from '~/pages/chat/helpers/canLoadConversation';

test('hội thoại đang mở chưa bị xóa → tải', () => {
  assert.equal(canLoadConversation('c1', null), true);
  assert.equal(canLoadConversation('c1', 'c2'), true);
});

test('hội thoại đang mở vừa bị xóa → không tải (tránh request 404 thừa)', () => {
  assert.equal(canLoadConversation('c1', 'c1'), false);
});

test('chưa chọn hội thoại → không tải', () => {
  assert.equal(canLoadConversation(null, null), false);
  assert.equal(canLoadConversation('', 'c1'), false);
});
