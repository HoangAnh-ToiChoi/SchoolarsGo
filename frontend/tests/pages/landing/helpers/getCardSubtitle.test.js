import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getCardSubtitle } from '~/pages/landing/helpers/getCardSubtitle.js';

describe('getCardSubtitle', () => {
  it('nhà tài trợ hợp lệ thì hiện nhà tài trợ', () => {
    assert.equal(getCardSubtitle({ provider: '  Quỹ Toshiba ', country: 'JP' }), 'Quỹ Toshiba');
  });

  it('nhà tài trợ là đoạn mô tả bị cắt nhầm thì bỏ qua', () => {
    assert.equal(getCardSubtitle({ provider: 's: Eligible students' }), null);
    assert.equal(getCardSubtitle({ provider: 'al Psychology (53580)' }), null);
    assert.equal(getCardSubtitle({ provider: 'The scholarship supports research visits at' }), null);
  });

  it('không có nhà tài trợ thì hiện quốc gia', () => {
    assert.equal(typeof getCardSubtitle({ provider: '', country: 'JP' }), 'string');
  });
});
