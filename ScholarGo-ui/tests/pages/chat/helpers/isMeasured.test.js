import test from 'node:test';
import assert from 'node:assert/strict';

import { isCount, isMeasured } from '~/pages/chat/helpers/isMeasured';

test('isMeasured: chỉ số hữu hạn không âm; 0 là số đo thật', () => {
  [0, 0.1, 12, 2901.5].forEach((value) => assert.equal(isMeasured(value), true));
  [null, undefined, '12', NaN, Infinity, -1, {}, []].forEach((value) => assert.equal(isMeasured(value), false));
});

test('isCount: chỉ số nguyên không âm; số lẻ là dữ liệu hỏng, không được làm tròn thành số đếm', () => {
  [0, 4, 2140].forEach((value) => assert.equal(isCount(value), true));
  [4.5, 0.1, -1, null, undefined, '4', NaN, Infinity, [4]].forEach((value) => assert.equal(isCount(value), false));
});
