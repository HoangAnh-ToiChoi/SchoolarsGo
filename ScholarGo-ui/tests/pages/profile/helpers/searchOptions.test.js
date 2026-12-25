import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { GOAL_COUNTRY_OPTIONS } from '~/pages/profile/constants/goalOptions.js';
import { searchOptions } from '~/pages/profile/helpers/searchOptions.js';

const search = (text, limit = 6) => searchOptions(GOAL_COUNTRY_OPTIONS, text, limit).map((option) => option.value);

describe('searchOptions', () => {
  it('khớp từ đầu chữ, không cần dấu: "ha" ra Hàn Quốc, Hà Lan, không ra Thái Lan', () => {
    const found = search('ha');
    assert.ok(found.includes('South Korea') && found.includes('Netherlands'));
    assert.ok(!found.includes('Thailand'));
  });

  it('tìm được theo cách gõ khác', () => {
    assert.deepEqual(search('Holland'), ['Netherlands']);
  });

  it('không quá limit; chưa gõ gì → mảng rỗng', () => {
    assert.equal(search('ha', 1).length, 1);
    assert.deepEqual(search('   '), []);
  });
});
