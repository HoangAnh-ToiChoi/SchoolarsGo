import test from 'node:test';
import assert from 'node:assert/strict';

import { pickLabel } from '~/pages/chat/helpers/pickLabel';

test('pickLabel: chỉ khóa có trong bảng nhãn; giá trị lạ hoặc trùng thuộc tính có sẵn của object → chữ thay thế', () => {
  const labels = { ai: 'Trợ lý AI', basic: 'Chế độ cơ bản' };

  assert.equal(pickLabel(labels, 'ai'), 'Trợ lý AI');
  ['turbo', 'constructor', 'toString', '__proto__', '', null, undefined, 3, {}].forEach((key) => {
    assert.equal(pickLabel(labels, key), 'chưa rõ');
  });
  assert.equal(pickLabel(labels, 'turbo', 'khác'), 'khác');
  assert.equal(pickLabel(labels, 'basic', 'khác'), 'Chế độ cơ bản');
});
