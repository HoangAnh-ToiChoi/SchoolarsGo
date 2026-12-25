import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { toSearchText } from '~/pages/profile/helpers/toSearchText.js';

describe('toSearchText', () => {
  it('bỏ dấu, chữ đ, chữ hoa và khoảng trắng hai đầu', () => {
    assert.equal(toSearchText('  Hàn Quốc '), 'han quoc');
    assert.equal(toSearchText('Đức'), 'duc');
  });

  it('không có giá trị → chuỗi rỗng', () => {
    assert.equal(toSearchText(null), '');
    assert.equal(toSearchText(undefined), '');
  });
});
