import test from 'node:test';
import assert from 'node:assert/strict';

import { getCopyText } from '~/pages/chat/helpers/getCopyText';

const answer = (content, extra) => ({ id: 'm1', role: 'assistant', content, ...extra });

test('bỏ dấu ** của chữ đậm, giữ xuống dòng, số nguồn và link đầy đủ', () => {
  const content = 'Hạn nộp **05/11/2027** [1].\n• **IELTS**: 6.5\nXem https://official.example/apply.';
  assert.equal(getCopyText(answer(content)), 'Hạn nộp 05/11/2027 [1].\n• IELTS: 6.5\nXem https://official.example/apply.');
});

test('bỏ khoảng trắng thừa hai đầu; không có chữ → chuỗi rỗng', () => {
  assert.equal(getCopyText(answer('\n Chào bạn \n')), 'Chào bạn');
  assert.equal(getCopyText(answer('')), '');
  assert.equal(getCopyText(answer(null)), '');
});

test('câu hỏi của người dùng → chuỗi rỗng, không có gì để chép', () => {
  assert.equal(getCopyText(answer('Học bổng nào còn mở?', { role: 'user' })), '');
});

test('câu trả lời bị ngắt giữa chừng nhưng đã lưu (có id) → vẫn chép được phần đã có', () => {
  assert.equal(getCopyText(answer('Nửa câu', { incomplete: true })), 'Nửa câu');
});

test('câu trả lời đang chạy, hoặc đứt trước khi lưu (chưa có id) → chuỗi rỗng', () => {
  assert.equal(getCopyText({ role: 'assistant', content: 'Nửa câu' }), '');
});
