import test from 'node:test';
import assert from 'node:assert/strict';

import { getSendErrorMessage } from '~/pages/chat/helpers/getSendErrorMessage';

test('lỗi có status dùng thông báo của server', () => {
  const err = Object.assign(new Error('Bạn gửi tin quá nhanh'), { status: 429 });
  assert.equal(getSendErrorMessage(err), 'Bạn gửi tin quá nhanh');
  assert.equal(getSendErrorMessage(Object.assign(new Error(''), { status: 500 })), 'Không gửi được câu hỏi, vui lòng thử lại.');
});

test('mất mạng (không có status) báo kiểm tra kết nối', () => {
  assert.match(getSendErrorMessage(new TypeError('Failed to fetch')), /kết nối internet/);
});

test('lượt trước chưa xong (429 CHAT_TURN_IN_PROGRESS) báo chờ', () => {
  const err = Object.assign(new Error('Câu hỏi trước của bạn chưa trả lời xong.'), { status: 429, code: 'CHAT_TURN_IN_PROGRESS' });
  assert.match(getSendErrorMessage(err), /đang được trả lời/);
});
