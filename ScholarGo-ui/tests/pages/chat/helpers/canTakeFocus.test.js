import test from 'node:test';
import assert from 'node:assert/strict';

import { canTakeFocus } from '~/pages/chat/helpers/canTakeFocus';

const body = { name: 'body' };
const sendButton = { name: 'nút gửi' };
const deleteDialogButton = { name: 'nút trong hộp thoại xóa' };
const composer = { contains: (node) => node === sendButton };
const page = (activeElement, extra) => ({ hasMouse: true, isSelecting: false, body, activeElement, ...extra });

test('không ai giữ focus (nút gợi ý vừa bấm đã biến mất) hoặc focus đang ở nút gửi → đưa con trỏ về ô nhập', () => {
  assert.equal(canTakeFocus(page(body), composer), true);
  assert.equal(canTakeFocus(page(null), composer), true);
  assert.equal(canTakeFocus(page(sendButton), composer), true);
});

test('người dùng đang ở chỗ khác có chủ ý → không cướp focus', () => {
  assert.equal(canTakeFocus(page(deleteDialogButton), composer), false);
});

test('đang bôi chọn chữ của câu trả lời → không đổi focus, kẻo mất vùng chọn', () => {
  assert.equal(canTakeFocus(page(body, { isSelecting: true }), composer), false);
});

test('điện thoại, máy tính bảng → không bao giờ tự focus: bàn phím ảo bật lên che câu trả lời', () => {
  for (const activeElement of [body, null, sendButton]) {
    assert.equal(canTakeFocus(page(activeElement, { hasMouse: false }), composer), false);
  }
});
