import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getVerifyView } from '~/pages/verifyEmail/helpers/getVerifyView.js';

describe('getVerifyView', () => {
  it('thiếu token là link hỏng, dù có kết quả khác', () => {
    assert.equal(getVerifyView({ token: '', isSuccess: true }), 'badLink');
    assert.equal(getVerifyView({ token: null }), 'badLink');
  });

  it('có token: thành công, rồi đang xác minh khi chưa có kết quả', () => {
    assert.equal(getVerifyView({ token: 't', isSuccess: true }), 'success');
    assert.equal(getVerifyView({ token: 't', isSuccess: false, error: null }), 'loading');
  });

  it('token sai / hết hạn / sai định dạng là link hỏng; lỗi khác là lỗi mạng (cho thử lại)', () => {
    for (const code of ['INVALID_VERIFY_TOKEN', 'EXPIRED_VERIFY_TOKEN', 'VALIDATION_ERROR']) {
      assert.equal(getVerifyView({ token: 't', error: { code } }), 'badLink', code);
    }
    assert.equal(getVerifyView({ token: 't', error: { code: 'NETWORK_ERROR' } }), 'networkError');
    assert.equal(getVerifyView({ token: 't', error: {} }), 'networkError');
  });
});
