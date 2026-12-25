import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getFieldMessage } from '~/pages/profile/helpers/getFieldMessage.js';

describe('getFieldMessage', () => {
  it('lỗi kiểm tra FE được ưu tiên', () => {
    assert.equal(getFieldMessage({ key: 'current', errors: { current: 'Nhập mật khẩu hiện tại' }, wrongCurrent: 'Sai' }), 'Nhập mật khẩu hiện tại');
  });

  it('sai mật khẩu cũ chỉ gắn vào ô current', () => {
    assert.equal(getFieldMessage({ key: 'current', errors: {}, wrongCurrent: 'Sai' }), 'Sai');
    assert.equal(getFieldMessage({ key: 'next', errors: {}, wrongCurrent: 'Sai' }), '');
  });
});
