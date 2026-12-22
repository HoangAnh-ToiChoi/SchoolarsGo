import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { parseCountryCodes } from '~/pages/admin/scholarships/helpers/parseCountryCodes.js';

describe('parseCountryCodes', () => {
  it('tách theo dấu phẩy, bỏ khoảng trắng, đổi chữ hoa, bỏ trùng', () => {
    assert.deepEqual(parseCountryCodes(' vn, la ,KH,VN'), ['VN', 'LA', 'KH']);
  });

  it('ô trống hoặc chỉ có dấu phẩy thì mảng rỗng', () => {
    assert.deepEqual(parseCountryCodes(''), []);
    assert.deepEqual(parseCountryCodes(' , '), []);
    assert.deepEqual(parseCountryCodes(undefined), []);
  });
});
