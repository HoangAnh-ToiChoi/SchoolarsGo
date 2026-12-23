import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { validateNewPassword } from '~/pages/profile/helpers/validateNewPassword.js';

const valid = { current: 'oldpass123', next: 'newpass123', confirm: 'newpass123' };

describe('validateNewPassword', () => {
  it('đủ điều kiện thì không có lỗi', () => {
    assert.deepEqual(validateNewPassword(valid), {});
  });

  it('thiếu mật khẩu hiện tại', () => {
    assert.equal(validateNewPassword({ ...valid, current: '' }).current, 'Nhập mật khẩu hiện tại');
  });

  it('mật khẩu mới dưới 8 ký tự', () => {
    const errors = validateNewPassword({ ...valid, next: '1234567', confirm: '1234567' });
    assert.match(errors.next, /tối thiểu 8/);
  });

  it('mật khẩu mới trùng mật khẩu cũ', () => {
    const errors = validateNewPassword({ current: 'samepass1', next: 'samepass1', confirm: 'samepass1' });
    assert.match(errors.next, /khác/);
  });

  it('nhập lại không khớp', () => {
    assert.equal(validateNewPassword({ ...valid, confirm: 'other-pass' }).confirm, 'Mật khẩu nhập lại chưa khớp');
  });
});
