import test from 'node:test';
import assert from 'node:assert/strict';

import { appendTurnMessages } from '~/pages/chat/helpers/appendTurnMessages';

const now = new Date('2026-12-21T10:00:00Z');
const draft = { mode: 'ai', content: 'Trả lời [1]', sources: [{ n: 1 }], error: null, done: { messageId: 'm2' } };

test('hội thoại mới: dựng vỏ hội thoại + 2 tin', () => {
  const result = appendTurnMessages(undefined, { conversationId: 'c1', isNew: true, scholarshipId: 's1', question: 'Hỏi gì?', draft, now });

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

test('thử lại cùng clientMessageId: không thêm lại câu hỏi, chỉ nối câu trả lời mới', () => {
  const first = appendTurnMessages(undefined, { conversationId: 'c1', question: 'x', clientMessageId: 'k1', draft: { ...draft, error: { code: 'E' } }, now });
  // Server lưu câu trả lời của lần thử lại thành tin mới, id khác câu trả lời dở
  const retried = appendTurnMessages(first, { conversationId: 'c1', question: 'x', clientMessageId: 'k1', draft: { ...draft, done: { messageId: 'm3' } }, now });

  assert.deepEqual(retried.messages.map((m) => m.id), ['local-q-k1', 'm2', 'm3']);
  assert.deepEqual(retried.messages.map((m) => m.incomplete), [false, true, false]);
});

test('thử lại sau khi hội thoại đã tải lại từ server: nhận ra câu hỏi qua client_message_id', () => {
  const previous = { id: 'c1', title: 'x', messages: [{ id: 'm1', client_message_id: 'k1', role: 'user', content: 'x' }] };
  const result = appendTurnMessages(previous, { conversationId: 'c1', question: 'x', clientMessageId: 'k1', draft, now });

  assert.deepEqual(result.messages.map((m) => m.id), ['m1', 'm2']);
});

test('tiêu đề tạm không cắt đôi emoji ở ký tự 80', () => {
  const question = `${'a'.repeat(79)}😀 học bổng`;
  assert.equal(appendTurnMessages(undefined, { conversationId: 'c1', isNew: true, question, draft, now }).title, 'a'.repeat(79));
});

const listed = { id: 'c1', title: 'Tên thật', scholarship_id: 's9', created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-02T00:00:00.000Z' };
const turn = { conversationId: 'c1', question: 'Hỏi gì?', clientMessageId: 'k1', draft, now };

test('hội thoại cũ chưa tải xong lịch sử: vỏ lấy tên, học bổng, ngày từ danh sách hội thoại', () => {
  const result = appendTurnMessages(undefined, { ...turn, conversations: [{ ...listed, id: 'c0' }, listed] });

  assert.deepEqual({ ...result, messages: undefined }, { ...listed, messages: undefined });
  assert.deepEqual(result.messages.map((m) => m.id), ['local-q-k1', 'm2']);
});

test('hội thoại do lượt này tạo, danh sách chưa có nó → tên tạm là câu hỏi', () => {
  const result = appendTurnMessages(undefined, { ...turn, isNew: true, conversations: [{ ...listed, id: 'c0' }] });

  assert.equal(result.title, 'Hỏi gì?');
  assert.equal(result.scholarship_id, null);
});

test('hội thoại có sẵn mà chưa biết tên (lịch sử chưa về, danh sách chưa có hoặc chưa về) → tên để trống, không lấy câu vừa hỏi', () => {
  const unlisted = appendTurnMessages(undefined, { ...turn, isNew: false, conversations: [{ ...listed, id: 'c0' }] });
  const noList = appendTurnMessages(undefined, { ...turn, isNew: false });

  assert.equal(unlisted.title, null);
  assert.equal(noList.title, null);
  assert.deepEqual(noList.messages.map((m) => m.id), ['local-q-k1', 'm2']);
});

test('hội thoại do lượt này tạo đã có trong danh sách → vẫn lấy tên của danh sách', () => {
  const result = appendTurnMessages(undefined, { ...turn, isNew: true, conversations: [listed] });

  assert.equal(result.title, 'Tên thật');
});

test('đã có dữ liệu hội thoại thì giữ dữ liệu đó, không lấy từ danh sách', () => {
  const previous = { id: 'c1', title: 'Đang mở', scholarship_id: null, messages: [] };
  const result = appendTurnMessages(previous, { ...turn, conversations: [listed] });

  assert.equal(result.title, 'Đang mở');
});

test('bản tải lại từ server đã gồm lượt này → undefined, cache giữ nguyên', () => {
  const reloaded = {
    ...listed,
    messages: [
      { id: 'm0', role: 'assistant', content: 'cũ' },
      { id: 'm1', client_message_id: 'k1', role: 'user', content: 'Hỏi gì?' },
      { id: 'm2', role: 'assistant', content: 'Trả lời [1]' },
    ],
  };

  assert.equal(appendTurnMessages(reloaded, turn), undefined);
});

test('ghi cùng một lượt hai lần: lần hai không thêm gì', () => {
  const first = appendTurnMessages(undefined, turn);

  assert.equal(appendTurnMessages(first, turn), undefined);
});

test('bản tải lại đọc trước khi lượt được lưu → nối lại cả lượt sau các tin cũ', () => {
  const reloaded = { ...listed, messages: [{ id: 'm0', role: 'assistant', content: 'cũ' }] };
  const result = appendTurnMessages(reloaded, turn);

  assert.equal(result.title, 'Tên thật');
  assert.deepEqual(result.messages.map((m) => m.id), ['m0', 'local-q-k1', 'm2']);
});

test('lượt không lưu được câu trả lời (done không có messageId): cùng `now` thì không nối bản thứ hai, tải lại xong vẫn nối lại được', () => {
  const failed = { ...turn, draft: { ...draft, error: { code: 'CHAT_STREAM_FAILED' }, done: { messageId: null } } };
  const first = appendTurnMessages(undefined, failed);
  const reloaded = { ...listed, messages: [{ id: 'm1', client_message_id: 'k1', role: 'user', content: 'Hỏi gì?' }] };

  assert.equal(appendTurnMessages(first, failed), undefined);
  assert.deepEqual(appendTurnMessages(reloaded, failed).messages.map((m) => m.id), ['m1', `local-reply-${now.getTime()}`]);
});
