import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { validateBirthYear } from '~/pages/profile/helpers/validateBirthYear.js';

describe('validateBirthYear', () => {
  it('bỏ trống là hợp lệ', () => {
    assert.equal(validateBirthYear('', 2026), '');
    assert.equal(validateBirthYear(null, 2026), '');
    assert.equal(validateBirthYear(undefined, 2026), '');
  });

  it('năm nguyên từ 1940 tới năm nay là hợp lệ, kể cả chuỗi số và hai đầu mút', () => {
    assert.equal(validateBirthYear('2002', 2026), '');
    assert.equal(validateBirthYear(1940, 2026), '');
    assert.equal(validateBirthYear(2026, 2026), '');
  });

  it('ngoài khoảng, số lẻ hoặc không phải số thì báo lỗi kèm khoảng hợp lệ', () => {
    for (const bad of [1939, 2027, '2002.5', 'abc']) {
      assert.equal(validateBirthYear(bad, 2026), 'Năm sinh từ 1940 đến 2026', String(bad));
    }
  });
});
