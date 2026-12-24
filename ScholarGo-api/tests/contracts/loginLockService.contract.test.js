import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Gọi thẳng loginLock.service (loginLock.contract.test.js đi qua auth.login): các nhánh model trả null,
// đang bị khóa / block, và luôn ném lỗi khi sai mật khẩu.
const loginLockModelRef = mockService(srcUrl('models/auth/loginLock.model.js'));

const { default: loginLock } = await import('~/services/auth/loginLock.service.js');

const MINUTE = 60 * 1000;
const user = (fields = {}) => ({ id: 'u1', login_blocked_at: null, login_locked_until: null, ...fields });

let escalateCalls;
beforeEach(() => {
  escalateCalls = [];
  loginLockModelRef.current = {
    async addFailure() {
      return { failed_login_count: 1, login_lock_level: 0 };
    },
    async escalate(userId, fromLevel, times) {
      escalateCalls.push({ userId, fromLevel, times });
      return { login_lock_level: fromLevel + 1 };
    },
    async reset(userId) {
      return { userId };
    },
  };
});

test('assertCanTry: chưa khóa thì cho thử; khóa đã hết hạn cũng cho thử', () => {
  assert.doesNotThrow(() => loginLock.assertCanTry(user()));
  assert.doesNotThrow(() => loginLock.assertCanTry(user({ login_locked_until: new Date(Date.now() - MINUTE) })));
});

test('assertCanTry: đang khóa tạm báo 429 kèm số giây; đã block báo 403', () => {
  assert.throws(
    () => loginLock.assertCanTry(user({ login_locked_until: new Date(Date.now() + 5 * MINUTE) })),
    error => error.code === 'LOGIN_TEMP_LOCKED' && error.statusCode === 429 && error.details.retry_after_seconds > 4 * 60,
  );
  assert.throws(() => loginLock.assertCanTry(user({ login_blocked_at: new Date() })), error => error.code === 'LOGIN_BLOCKED');
});

test('rejectWrongPassword: không tìm thấy dòng khóa (model trả null) → chỉ báo sai chung, không leo thang', async () => {
  loginLockModelRef.current.addFailure = async function addFailure() {
    return null;
  };
  await assert.rejects(loginLock.rejectWrongPassword(user()), error => error.code === 'INVALID_CREDENTIALS' && error.details === null);
  assert.equal(escalateCalls.length, 0);
});

test('rejectWrongPassword: còn nhiều lượt → sai chung; hết lượt → leo thang đúng mức đang có', async () => {
  await assert.rejects(loginLock.rejectWrongPassword(user()), error => error.code === 'INVALID_CREDENTIALS');

  loginLockModelRef.current.addFailure = async function addFailure() {
    return { failed_login_count: 10, login_lock_level: 0 };
  };
  await assert.rejects(loginLock.rejectWrongPassword(user()), error => error.code === 'LOGIN_TEMP_LOCKED');
  assert.equal(escalateCalls.length, 1);
  assert.equal(escalateCalls[0].fromLevel, 0);
  assert.equal(escalateCalls[0].times.blockedAt, null);
});

test('rejectWrongPassword: request khác đã leo thang trước (escalate trả null) → chỉ báo sai chung', async () => {
  loginLockModelRef.current.addFailure = async function addFailure() {
    return { failed_login_count: 10, login_lock_level: 0 };
  };
  loginLockModelRef.current.escalate = async function escalate() {
    return null;
  };
  await assert.rejects(loginLock.rejectWrongPassword(user()), error => error.code === 'INVALID_CREDENTIALS');
});

test('rejectWrongPassword: hết lượt ở mức 2 → block (không có hạn mở khóa)', async () => {
  loginLockModelRef.current.addFailure = async function addFailure() {
    return { failed_login_count: 5, login_lock_level: 2 };
  };
  await assert.rejects(loginLock.rejectWrongPassword(user()), error => error.code === 'LOGIN_BLOCKED');
  assert.equal(escalateCalls[0].times.lockedUntil, null);
  assert.ok(escalateCalls[0].times.blockedAt instanceof Date);
});

test('reset chuyển thẳng cho model theo userId', async () => {
  assert.deepEqual(await loginLock.reset('u1'), { userId: 'u1' });
});
