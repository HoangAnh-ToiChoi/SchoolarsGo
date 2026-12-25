import test from 'node:test';
import assert from 'node:assert/strict';

import { formatCount, toCountText } from '~/pages/chat/helpers/formatCount';

test('formatCount: ngăn nghìn kiểu Việt Nam', () => {
  assert.equal(formatCount(0), '0');
  assert.equal(formatCount(186), '186');
  assert.equal(formatCount(2140), '2.140');
});

test('toCountText: có số thì định dạng, không có thì "chưa đo được"; số 0 thật vẫn là 0, số lẻ không được làm tròn', () => {
  assert.equal(toCountText(2140), '2.140');
  assert.equal(toCountText(0), '0');
  [null, undefined, '4', 4.5, -1].forEach((value) => assert.equal(toCountText(value), 'chưa đo được'));
});
