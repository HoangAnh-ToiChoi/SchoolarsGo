import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

import { srcUrl } from './helpers/mockService.js';

// Model thật, chỉ giả transaction: ghi lại từng câu SQL để biết việc chính, đá phiên và nhật ký đi cùng nhau
const ACTOR = { id: 'admin-1', email: 'admin@x.vn', ip: '127.0.0.1' };
let calls;
let users;

const client = {
  async query(sql, params = []) {
    calls.push({ sql, params });
    if (sql.includes('WHERE role = $1 AND is_active')) return { rows: users.filter(u => u.role === 'admin' && u.is_active) };
    if (sql.startsWith('SELECT')) return { rows: users.filter(u => u.id === params[0]) };
    if (sql.startsWith('UPDATE users')) return { rows: users.filter(u => params.includes(u.id)) };
    return { rows: [] };
  },
};
mock.module(srcUrl('configs/database.config.js'), {
  namedExports: { runInTransaction: work => work(client), query: client.query, queryOne: async () => null, pool: {} },
});
const { default: userService } = await import('~/services/user.service.js');

test.beforeEach(() => {
  calls = [];
  users = [
    { id: 'admin-1', role: 'admin', is_active: true, email: 'admin@x.vn' },
    { id: 'u1', role: 'user', is_active: true, email: 'u1@x.vn' },
  ];
});

const revokeReasons = () => calls.filter(c => c.sql.startsWith('UPDATE user_sessions')).map(c => c.params);
const auditCount = () => calls.filter(c => c.sql.includes('admin_audit_logs')).length;

test('T10/T11: đổi quyền và khóa tài khoản chỉ đá phiên của đúng người đó, kèm một dòng nhật ký', async () => {
  await userService.changeRole('u1', 'admin', ACTOR);
  await userService.changeStatus('u1', false, ACTOR);

  assert.deepEqual(revokeReasons(), [['u1', 'role_changed'], ['u1', 'locked']]);
  assert.equal(auditCount(), 2);
});

test('admin mở khóa đăng nhập: đưa bộ khóa về 0 và ghi nhật ký', async () => {
  const user = await userService.unlockLogin('u1', ACTOR);

  assert.equal(user.id, 'u1');
  assert.match(calls[0].sql, /login_lock_level = 0, login_locked_until = NULL, login_blocked_at = NULL/);
  assert.equal(auditCount(), 1);
});

test('admin mở khóa đăng nhập: không thấy user thì 404, không ghi nhật ký', async () => {
  await assert.rejects(userService.unlockLogin('ghost', ACTOR), error => error.statusCode === 404);
  assert.equal(auditCount(), 0);
});
