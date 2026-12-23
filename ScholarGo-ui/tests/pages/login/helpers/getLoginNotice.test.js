import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getLoginNotice } from '~/pages/login/helpers/getLoginNotice.js';

const fail = (message, extra) => Object.assign(new Error(message), extra);

describe('getLoginNotice', () => {
  it('không có lỗi thì không có thông báo', () => {
    assert.equal(getLoginNotice(null), null);
  });

  it('khóa tạm: lấy số giây còn lại từ details', () => {
    const notice = getLoginNotice(fail('Thử lại sau 10 phút', { status: 429, code: 'LOGIN_TEMP_LOCKED', details: { retry_after_seconds: 600 } }));
    assert.deepEqual(notice, { kind: 'locked', message: 'Thử lại sau 10 phút', retryAfterSeconds: 600 });
  });

  it('bị block hẳn', () => {
    assert.equal(getLoginNotice(fail('Email đã bị khóa', { status: 403, code: 'LOGIN_BLOCKED' })).kind, 'blocked');
  });

  it('sai kèm số lần còn lại là cảnh báo', () => {
    const notice = getLoginNotice(fail('Còn 3 lần', { status: 401, code: 'INVALID_CREDENTIALS', details: { attempts_left: 3 } }));
    assert.equal(notice.kind, 'warning');
  });

  it('sai thường và lỗi khác là error', () => {
    assert.equal(getLoginNotice(fail('Email hoặc mật khẩu không đúng', { status: 401, code: 'INVALID_CREDENTIALS' })).kind, 'error');
    assert.equal(getLoginNotice(new Error('Không thể kết nối máy chủ')).kind, 'error');
  });
});
