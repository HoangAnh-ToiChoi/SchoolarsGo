import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getSubmitLabel } from '~/pages/profile/helpers/getSubmitLabel.js';

describe('getSubmitLabel', () => {
  it('đang gửi', () => assert.equal(getSubmitLabel({ isPending: true, hasError: true }), 'Đang đổi…'));
  it('có lỗi chung thì cho thử lại', () => assert.equal(getSubmitLabel({ isPending: false, hasError: true }), 'Thử lại'));
  it('bình thường', () => assert.equal(getSubmitLabel({ isPending: false, hasError: false }), 'Đổi mật khẩu'));
});
