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

test('tải lại ở nền hỏng khi đã có tin → vẫn messages; 404 (hội thoại đã bị xóa) → missing', () => {
  const loaded = { ...idle, isError: true, data: { messages: [{ id: 'm1' }] } };
  assert.equal(getConversationView({ conversationId: 'c1', query: { ...loaded, error: { status: 500 } }, hasTurn: false }), 'messages');
  assert.equal(getConversationView({ conversationId: 'c1', query: { ...loaded, error: { status: 404 } }, hasTurn: false }), 'missing');
  assert.equal(getConversationView({ conversationId: 'c1', query: { ...loaded, data: { messages: [] }, error: { status: 500 } }, hasTurn: false }), 'error');
});

test('mất mạng khi chưa có dữ liệu → offline, không nhầm thành hội thoại rỗng; đã có tin hoặc đang có lượt → vẫn messages', () => {
  const paused = { ...idle, fetchStatus: 'paused' };
  assert.equal(getConversationView({ conversationId: 'c1', query: paused, hasTurn: false }), 'offline');
  assert.equal(getConversationView({ conversationId: 'c1', query: { ...paused, data: { messages: [{ id: 'm1' }] } }, hasTurn: false }), 'messages');
  assert.equal(getConversationView({ conversationId: 'c1', query: paused, hasTurn: true }), 'messages');
  assert.equal(getConversationView({ conversationId: null, query: idle, hasTurn: false }), 'empty');
});
