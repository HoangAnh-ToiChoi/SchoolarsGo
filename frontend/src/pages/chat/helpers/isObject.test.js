import test from 'node:test';
import assert from 'node:assert/strict';

import { isObject } from '~/pages/chat/helpers/isObject';

test('isObject: chỉ object dạng { khóa: giá trị }, kể cả object rỗng', () => {
  [{}, { mode: 'ai' }, { chatbot: null }].forEach((value) => assert.equal(isObject(value), true));
});

test('isObject: null, mảng và giá trị không phải object → false', () => {
  [null, undefined, [], [{ mode: 'ai' }], 'ai', '', 0, 12, NaN, true, false].forEach((value) => assert.equal(isObject(value), false));
});
