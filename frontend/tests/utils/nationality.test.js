import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { countryName, formatCountryList, NATIONALITY_OPTIONS } from '~/utils/nationality.js';
import { ISO_COUNTRY_CODES } from '~/utils/constants.js';

describe('countryName', () => {
  it('mã ISO → tên tiếng Việt, không phân biệt hoa thường', () => {
    assert.equal(countryName('VN'), 'Việt Nam');
    assert.equal(countryName('gb'), 'Vương quốc Anh');
  });

  it('giá trị không phải mã 2 chữ thì giữ nguyên, không ném lỗi', () => {
    assert.equal(countryName('Vietnam'), 'Vietnam');
    assert.equal(countryName(''), '');
  });
});

describe('formatCountryList', () => {
  it('"VN, LA" → "Việt Nam, Lào"', () => {
    assert.equal(formatCountryList('VN, LA'), 'Việt Nam, Lào');
  });
});

describe('NATIONALITY_OPTIONS', () => {
  it('đủ 249 mã ISO, Việt Nam đứng đầu, còn lại xếp theo tên', () => {
    assert.equal(ISO_COUNTRY_CODES.length, 249);
    assert.equal(new Set(ISO_COUNTRY_CODES).size, 249);
    assert.equal(NATIONALITY_OPTIONS.length, 249);
    assert.deepEqual(NATIONALITY_OPTIONS[0], { value: 'VN', label: 'Việt Nam' });

    const rest = NATIONALITY_OPTIONS.slice(1).map(({ label }) => label);
    const sorted = [...rest].sort((a, b) => a.localeCompare(b, 'vi'));
    assert.deepEqual(rest, sorted);
  });
});
