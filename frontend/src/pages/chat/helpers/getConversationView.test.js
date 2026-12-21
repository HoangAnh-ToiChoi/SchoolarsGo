import test from 'node:test';
import assert from 'node:assert/strict';

import { getConversationView } from '~/pages/chat/helpers/getConversationView';

const idle = { isLoading: false, isError: false, data: undefined, error: null };

test('hội thoại mới chưa có tin → empty; có lượt đang chạy → messages', () => {
  assert.equal(getConversationView({ conversationId: null, query: idle, hasTurn: false }), 'empty');
  assert.equal(getConversationView({ conversationId: null, query: idle, hasTurn: true }), 'messages');
});

test('đang tải / lỗi / 404 của hội thoại đã chọn', () => {
  assert.equal(getConversationView({ conversationId: 'c1', query: { ...idle, isLoading: true }, hasTurn: false }), 'loading');
  assert.equal(getConversationView({ conversationId: 'c1', query: { ...idle, isError: true, error: { status: 500 } }, hasTurn: false }), 'error');
  assert.equal(getConversationView({ conversationId: 'c1', query: { ...idle, isError: true, error: { status: 404 } }, hasTurn: false }), 'missing');
});

test('có tin → messages', () => {
  const query = { ...idle, data: { messages: [{ id: 'm1' }] } };
  assert.equal(getConversationView({ conversationId: 'c1', query, hasTurn: false }), 'messages');
});
