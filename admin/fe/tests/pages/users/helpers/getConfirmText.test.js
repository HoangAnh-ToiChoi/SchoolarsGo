import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getStatusConfirmText } from '~/pages/users/helpers/getConfirmText.js';

describe('getStatusConfirmText', () => {
  it('tài khoản đang hoạt động thì hỏi khóa, gọi bằng email', () => {
    const text = getStatusConfirmText({ is_active: true, full_name: 'An', email: 'an@x.vn' });
    assert.equal(text.title, 'Khóa tài khoản');
    assert.equal(text.description, 'an@x.vn sẽ bị đăng xuất khỏi mọi thiết bị và không đăng nhập được nữa cho tới khi mở lại.');
    assert.equal(text.variant, 'destructive');
  });

  it('tài khoản bị khóa thì hỏi mở', () => {
    const text = getStatusConfirmText({ is_active: false, email: 'an@x.vn' });
    assert.equal(text.title, 'Mở tài khoản');
    assert.equal(text.description, 'an@x.vn sẽ đăng nhập lại được.');
    assert.equal(text.confirmLabel, 'Mở tài khoản');
  });
});
