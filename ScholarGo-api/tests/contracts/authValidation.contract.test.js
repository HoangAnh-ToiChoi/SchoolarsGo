import { test } from 'node:test';
import assert from 'node:assert/strict';

import { registerSchema, resetPasswordSchema, changePasswordSchema } from '~/validations/auth/auth.validation.js';

const registerBody = password => ({ email: 'a@b.com', password, full_name: 'An Nguyen' });

test('đăng ký: mật khẩu 7 ký tự bị từ chối, 8 ký tự được chấp nhận', () => {
  assert.equal(registerSchema.safeParse(registerBody('1234567')).success, false);
  assert.equal(registerSchema.safeParse(registerBody('12345678')).success, true);
});

test('đặt lại mật khẩu: tối thiểu 8 ký tự', () => {
  assert.equal(resetPasswordSchema.safeParse({ token: 't', password: '1234567' }).success, false);
  assert.equal(resetPasswordSchema.safeParse({ token: 't', password: '12345678' }).success, true);
});

test('đổi mật khẩu: cần mật khẩu cũ và mật khẩu mới tối thiểu 8 ký tự', () => {
  assert.equal(changePasswordSchema.safeParse({ current_password: '', new_password: '12345678' }).success, false);
  assert.equal(changePasswordSchema.safeParse({ current_password: 'x', new_password: '1234567' }).success, false);
  assert.equal(changePasswordSchema.safeParse({ current_password: 'x', new_password: '12345678' }).success, true);
});
