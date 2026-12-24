import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Khóa đăng nhập tăng dần theo email: sai 10 lần khóa 10 phút, rồi mỗi 5 lần sai khóa gấp đôi, lần khóa thứ 3 block.
const authModelRef = mockService(srcUrl('models/auth/auth.model.js'));
const loginLockModelRef = mockService(srcUrl('models/auth/loginLock.model.js'));
const sessionModelRef = mockService(srcUrl('models/auth/session.model.js'));
const hashRef = mockService(srcUrl('utils/hash.js'));

const { default: auth } = await import('~/services/auth/auth.service.js');
const { attemptsAllowed, lockDurationMs, isBlockLevel, retryAfterSeconds } = await import('~/utils/auth/loginLockout.js');

const MINUTE = 60 * 1000;
const RIGHT = 'dung-mat-khau';

// Một dòng users giả + model giả chạy đúng như SQL (tăng đếm, so mức khóa rồi đổi, reset)
let user;
function fakeLockModel() {
  return {
    addFailure: async () => {
      user.failed_login_count += 1;
      return { failed_login_count: user.failed_login_count, login_lock_level: user.login_lock_level };
    },
    escalate: async (_id, fromLevel, { lockedUntil, blockedAt }) => {
      if (user.login_lock_level !== fromLevel) return null;
      Object.assign(user, { login_lock_level: fromLevel + 1, failed_login_count: 0, login_locked_until: lockedUntil, login_blocked_at: blockedAt });
      return { login_lock_level: user.login_lock_level };
    },
    reset: async () => Object.assign(user, { failed_login_count: 0, login_lock_level: 0, login_locked_until: null, login_blocked_at: null }),
  };
}

beforeEach(() => {
  user = { id: 'u1', role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z', password_hash: 'h', failed_login_count: 0, login_lock_level: 0, login_locked_until: null, login_blocked_at: null };
  authModelRef.current = { findByEmailWithCredentials: async () => ({ ...user }), updateLastLogin: async () => {} };
  loginLockModelRef.current = fakeLockModel();
  sessionModelRef.current = { createWithLimit: async () => {} };
  hashRef.current = { compare: async plain => plain === RIGHT };
});

const wrong = () => auth.login('a@b.com', 'sai');
const wrongTimes = async times => { for (let i = 0; i < times; i += 1) await wrong().catch(() => {}); };
const expire = () => { user.login_locked_until = new Date(Date.now() - 1000); };

test('hàm thuần: ngưỡng, thời gian khóa gấp đôi, mức block, giây còn lại', () => {
  assert.equal(attemptsAllowed(0), 10);
  assert.equal(attemptsAllowed(1), 5);
  assert.equal(attemptsAllowed(2), 5);
  assert.equal(lockDurationMs(1), 10 * MINUTE);
  assert.equal(lockDurationMs(2), 20 * MINUTE);
  assert.equal(isBlockLevel(2), false);
  assert.equal(isBlockLevel(3), true);
  assert.equal(retryAfterSeconds(null), 0);
  assert.equal(retryAfterSeconds(new Date(1000), 5000), 0);
  assert.equal(retryAfterSeconds(new Date(61000), 1000), 60);
});

test('sai dưới ngưỡng: báo sai bình thường, chưa cảnh báo', async () => {
  await assert.rejects(wrong(), error => error.code === 'INVALID_CREDENTIALS' && error.details === null);
});

test('còn 3 lần là bắt đầu cảnh báo kèm số lần còn lại và số phút sẽ bị khóa', async () => {
  await wrongTimes(6);
  await assert.rejects(wrong(), error => error.code === 'INVALID_CREDENTIALS'
    && error.details.attempts_left === 3 && error.details.will_block === false && error.details.lock_minutes === 10);
});

test('lần sai thứ 10: khóa 10 phút, trả số giây còn lại; đúng mật khẩu lúc đang khóa cũng bị từ chối', async () => {
  await wrongTimes(9);
  await assert.rejects(wrong(), error => error.code === 'LOGIN_TEMP_LOCKED' && error.statusCode === 429
    && error.details.retry_after_seconds > 9 * 60 && error.details.retry_after_seconds <= 10 * 60);
  await assert.rejects(auth.login('a@b.com', RIGHT), error => error.code === 'LOGIN_TEMP_LOCKED');
});

test('hết khóa: sai thêm 5 lần bị khóa 20 phút (gấp đôi), cảnh báo ở lần cuối là khóa lần chặn', async () => {
  await wrongTimes(10);
  expire();
  await wrongTimes(4);
  await assert.rejects(wrong(), error => error.code === 'LOGIN_TEMP_LOCKED' && error.details.retry_after_seconds > 19 * 60);
  assert.equal(user.login_lock_level, 2);
});

test('lần khóa thứ 3 là block email: mật khẩu đúng cũng không vào, báo dùng Quên mật khẩu', async () => {
  await wrongTimes(10);
  expire();
  await wrongTimes(5);
  expire();
  await wrongTimes(4);
  await assert.rejects(wrong(), error => error.code === 'LOGIN_BLOCKED' && error.statusCode === 403);
  assert.ok(user.login_blocked_at);
  await assert.rejects(auth.login('a@b.com', RIGHT), error => error.code === 'LOGIN_BLOCKED' && /Quên mật khẩu/.test(error.message));
});

test('cảnh báo trước lần khóa cuối nói rõ sẽ khóa hẳn', async () => {
  await wrongTimes(10);
  expire();
  await wrongTimes(5);
  expire();
  await wrongTimes(1);
  await assert.rejects(wrong(), error => error.details?.attempts_left === 3 && error.details.will_block === true);
});

test('đăng nhập đúng xóa bộ đếm và mức khóa', async () => {
  await wrongTimes(10);
  expire();
  await wrongTimes(2);
  const result = await auth.login('a@b.com', RIGHT);
  assert.ok(result.accessToken);
  assert.equal(user.login_lock_level, 0);
  assert.equal(user.failed_login_count, 0);
});

test('đặt lại mật khẩu mở block', async () => {
  user.login_blocked_at = new Date();
  user.login_lock_level = 3;
  authModelRef.current = {
    findByResetToken: async () => ({ id: 'u1', is_active: true, reset_token_expires: new Date(Date.now() + MINUTE) }),
    updatePasswordHash: async () => {},
  };
  hashRef.current = { hash: async () => 'new-hash' };
  sessionModelRef.current = { revokeAllForUser: async () => {} };
  await auth.resetPassword('raw', 'new-password');
  assert.equal(user.login_blocked_at, null);
  assert.equal(user.login_lock_level, 0);
});

test('email không tồn tại chỉ báo sai chung, không đụng bộ khóa', async () => {
  authModelRef.current = { findByEmailWithCredentials: async () => null };
  await assert.rejects(wrong(), error => error.code === 'INVALID_CREDENTIALS' && error.details === null);
  assert.equal(user.failed_login_count, 0);
});

test('hai request sai cùng lúc ở ngưỡng chỉ khóa một lần', async () => {
  user.failed_login_count = 9;
  const results = await Promise.allSettled([wrong(), wrong()]);
  const locked = results.filter(r => r.reason?.code === 'LOGIN_TEMP_LOCKED').length;
  assert.equal(locked, 1);
  assert.equal(user.login_lock_level, 1);
});
