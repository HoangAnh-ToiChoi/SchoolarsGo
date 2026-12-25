import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { mockService, srcUrl } from './helpers/mockService.js';
import { toSessionUser } from '~/utils/auth/sessionUser.js';

process.env.CORS_ORIGINS = 'https://good.example,https://other.example';

// Service dùng model đã import sẵn nên giả lập các module model/hash trước khi nạp service.
// Mỗi test gán `.current` = bản giả riêng. Token service chạy thật với khóa từ tests/setupEnv.js.
const sessionModelRef = mockService(srcUrl('models/auth/session.model.js'));
const authModelRef = mockService(srcUrl('models/auth/auth.model.js'));
const hashRef = mockService(srcUrl('utils/hash.js'));
// Đặt lại mật khẩu và đăng nhập đúng đều gọi reset khóa đăng nhập; chi tiết khóa nằm ở loginLock.contract.test.js
const loginLockRef = mockService(srcUrl('models/auth/loginLock.model.js'));
loginLockRef.current = { reset: async () => {} };

const { default: tokens } = await import('~/services/auth/token.service.js');
const { default: sessions } = await import('~/services/auth/session.service.js');
const { default: auth } = await import('~/services/auth/auth.service.js');
const { getAuthSecrets } = await import('~/configs/jwt.config.js');
// cors.config đọc env lúc nạp nên phải nạp động sau khi đặt CORS_ORIGINS
const { isAllowedOrigin } = await import('~/configs/cors.config.js');

const { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } = process.env;
const activeUser = (role = 'user') => ({ findSessionUserById: async () => ({ id: 'u1', role, is_active: true, email_verified_at: '2026-01-01T00:00:00Z' }) });

class MemorySessions {
  rows = new Map();
  async createWithLimit(session) {
    const active = [...this.rows.values()].filter(row => row.user_id === session.userId && !row.revoked_at);
    if (active.length >= 3) active.sort((a, b) => new Date(a.last_used_at) - new Date(b.last_used_at))[0].revoked_at = new Date();
    this.rows.set(session.sessionId, { id: session.sessionId, user_id: session.userId, refresh_token_hash: session.refreshTokenHash, expires_at: session.expiresAt, revoked_at: null, last_used_at: new Date() });
  }
  async findById(id) { return this.rows.get(id) || null; }
  async rotate(id, values) {
    const row = this.rows.get(id);
    if (!row || row.revoked_at || row.refresh_token_hash !== values.currentTokenHash) return null;
    Object.assign(row, { refresh_token_hash: values.refreshTokenHash, previous_token_hash: values.previousTokenHash, rotated_at: new Date(), expires_at: values.expiresAt });
    return row;
  }
  async revoke(id, reason) { const row = this.rows.get(id); if (row) Object.assign(row, { revoked_at: new Date(), revoked_reason: reason }); }
  async revokeAllForUser() {}
  async revokeForUser() { return { id: 'x' }; }
  async listActive() { return []; }
}

let clock;
beforeEach(() => {
  clock = Date.now;
});

test('T1: access and refresh lifetimes are 15 minutes and 7 days; only a hash is persisted', async () => {
  const repo = new MemorySessions();
  sessionModelRef.current = repo;
  authModelRef.current = activeUser();
  const result = await sessions.start({ id: 'u1', role: 'user', full_name: 'A' }, 'Chrome/Windows');
  const access = jwt.decode(result.accessToken);
  const refresh = jwt.decode(result.refreshToken);
  assert.equal(access.exp - access.iat, 900);
  assert.equal(refresh.exp - refresh.iat, 604800);
  assert.notEqual([...repo.rows.values()][0].refresh_token_hash, result.refreshToken);
  assert.equal([...repo.rows.values()][0].refresh_token_hash, tokens.hashToken(result.refreshToken));
});

test('T3/T4: verify access expiration and reject wrong algorithms or secrets', () => {
  const valid = tokens.signAccess({ userId: 'u1', sessionId: 's1', role: 'user' });
  assert.equal(tokens.verifyAccess(valid).sub, 'u1');
  assert.throws(() => tokens.verifyAccess(jwt.sign({ sub: 'u1' }, 'wrong-secret-that-is-long-enough-to-work')),
    error => error.code === 'ACCESS_TOKEN_INVALID');
  assert.throws(() => tokens.verifyAccess(jwt.sign({ sub: 'u1' }, JWT_ACCESS_SECRET, { algorithm: 'none' })),
    error => error.code === 'ACCESS_TOKEN_INVALID');
  const expired = jwt.sign({ sub: 'u1', exp: Math.floor(Date.now() / 1000) - 1 }, JWT_ACCESS_SECRET, { algorithm: 'HS256' });
  assert.throws(() => tokens.verifyAccess(expired), error => error.code === 'ACCESS_TOKEN_EXPIRED');
});

test('T5/T8: rotation stores previous hash, slides expiry, and recognizes a recent replay as a race', async () => {
  const repo = new MemorySessions();
  sessionModelRef.current = repo;
  authModelRef.current = activeUser('admin');
  const start = await sessions.start({ id: 'u1', role: 'user' }, 'Firefox');
  const rotated = await sessions.refresh(start.refreshToken);
  const row = [...repo.rows.values()][0];
  assert.equal(row.previous_token_hash, tokens.hashToken(start.refreshToken));
  assert.equal(new Date(row.expires_at).getTime() - Date.now() < 604801000, true);
  assert.equal(jwt.decode(rotated.accessToken).role, 'admin');
  await assert.rejects(sessions.refresh(start.refreshToken), error => error.code === 'REFRESH_RACE');
  assert.equal(row.revoked_at, null);
});

test('T7/T12: an old token after the race window revokes the session and logout prevents refresh', async () => {
  const repo = new MemorySessions();
  sessionModelRef.current = repo;
  authModelRef.current = activeUser();
  const start = await sessions.start({ id: 'u1', role: 'user' });
  const current = await sessions.refresh(start.refreshToken);
  const row = [...repo.rows.values()][0];
  row.rotated_at = new Date(Date.now() - 31000);
  await assert.rejects(sessions.refresh(start.refreshToken), error => error.code === 'REFRESH_TOKEN_REUSED');
  assert.equal(row.revoked_reason, 'reused');
  await sessions.end(current.refreshToken);
  await assert.rejects(sessions.refresh(current.refreshToken), error => error.code === 'SESSION_REVOKED');
});

test('T16: missing or short secrets are rejected', () => {
  assert.throws(() => getAuthSecrets({}), /JWT_ACCESS_SECRET/);
  assert.throws(() => getAuthSecrets({ JWT_ACCESS_SECRET: 'short', JWT_REFRESH_SECRET: 'also-short' }), /at least 32/);
});

test('T2: locked accounts cannot log in or create sessions', async () => {
  let started = false;
  authModelRef.current = { findByEmailWithCredentials: async () => ({ id: 'u1', is_active: false, password_hash: 'hash' }) };
  hashRef.current = { compare: async () => true };
  sessionModelRef.current = { createWithLimit: async () => { started = true; } };
  await assert.rejects(auth.login('a@b.com', 'pass'), error => error.code === 'ACCOUNT_LOCKED' && error.statusCode === 403);
  assert.equal(started, false);
});

test('T2b: chủ tài khoản bị vô hiệu hóa đăng nhập thì mọi admin nhận mail, mỗi ngày một lần; sai mật khẩu thì không', async () => {
  const mails = [];
  const realFetch = globalThis.fetch;
  const realLoginLock = loginLockRef.current;
  Object.assign(process.env, { BREVO_API_KEY: 'k', BREVO_SENDER_EMAIL: 'sender@x.test' });
  globalThis.fetch = async (_url, { body }) => { mails.push(JSON.parse(body)); return { ok: true }; };
  let isPasswordRight = false;
  hashRef.current = { compare: async () => isPasswordRight };
  loginLockRef.current = { addFailure: async () => ({ failed_login_count: 1, login_lock_level: 0 }) };
  authModelRef.current = {
    findByEmailWithCredentials: async () => ({ id: 'off1', email: 'lan@x.test', is_active: false, password_hash: 'h' }),
    findActiveAdminEmails: async () => ['ad1@x.test', 'ad2@x.test'],
  };
  const attempt = async () => {
    await assert.rejects(auth.login('lan@x.test', 'pass'));
    await new Promise(resolve => { setImmediate(resolve); });
  };

  try {
    await attempt();
    assert.equal(mails.length, 0, 'người không biết mật khẩu không làm admin nhận mail');
    isPasswordRight = true;
    await attempt();
    await attempt();
    assert.deepEqual(mails.map(mail => mail.to[0].email), ['ad1@x.test', 'ad2@x.test']);
    assert.match(mails[0].htmlContent, /lan@x\.test/);
  } finally {
    globalThis.fetch = realFetch;
    loginLockRef.current = realLoginLock;
    delete process.env.BREVO_API_KEY;
    delete process.env.BREVO_SENDER_EMAIL;
  }
});

test('T2c: disabledAccount.reject luôn báo ACCOUNT_LOCKED; không có admin hoặc đọc DB lỗi cũng không đổi câu báo, lỗi thì lần sau báo lại', async () => {
  const { default: disabledAccountService } = await import('~/services/auth/disabledAccount.service.js');
  let reads = 0;
  let isDbDown = true;
  authModelRef.current = {
    findActiveAdminEmails: async () => {
      reads += 1;
      if (isDbDown) throw new Error('db down');
      return [];
    },
  };
  const attempt = async () => {
    assert.throws(() => disabledAccountService.reject({ id: 'off2', email: 'minh@x.test' }), error => error.code === 'ACCOUNT_LOCKED');
    await new Promise(resolve => { setImmediate(resolve); });
  };

  await attempt();
  isDbDown = false;
  await attempt();
  assert.equal(reads, 2, 'lần trước lỗi thì lần sau phải thử báo lại');
  await attempt();
  assert.equal(reads, 2, 'đã xử lý trong ngày thì không làm lại');
});

test('T6: refresh tokens expire after seven days', () => {
  const expired = jwt.sign({ sub: 'u1', sid: 's1', exp: Math.floor(Date.now() / 1000) - 1 }, JWT_REFRESH_SECRET, { algorithm: 'HS256' });
  assert.throws(() => tokens.verifyRefresh(expired), error => error.code === 'REFRESH_TOKEN_EXPIRED');
});

test('T9: the fourth device revokes the least recently used session', async () => {
  const repo = new MemorySessions();
  sessionModelRef.current = repo;
  authModelRef.current = {};
  const started = await Promise.all([1, 2, 3, 4].map(() => sessions.start({ id: 'u1', role: 'user' })));
  const rows = [...repo.rows.values()];
  assert.equal(rows.filter(row => !row.revoked_at).length, 3);
  assert.equal(rows[0].revoked_at instanceof Date, true);
  await assert.rejects(sessions.refresh(started[0].refreshToken), error => error.code === 'SESSION_REVOKED');
});

test('T10/T11: password reset revokes only the affected user sessions', async () => {
  const revoked = [];
  sessionModelRef.current = { revokeAllForUser: async (id, reason) => { revoked.push({ id, reason }); } };
  authModelRef.current = {
    findByResetToken: async () => ({ id: 'u3', reset_token_expires: new Date(Date.now() + 60000) }),
    updatePasswordHash: async () => {},
  };
  hashRef.current = { hash: async () => 'new-hash' };
  await auth.resetPassword('raw', 'new-password');
  assert.deepEqual(revoked, [{ id: 'u3', reason: 'password_reset' }]);
});

test('T13/T14: session ownership errors and public user fields are constrained', async () => {
  sessionModelRef.current = { revokeForUser: async () => null };
  await assert.rejects(sessions.endOne('u1', 'other-session'), error => error.statusCode === 404);
  // Chưa đặt ảnh: avatar là Gravatar theo bản băm SHA-256 của email; email và SĐT không lộ ra ngoài
  const publicUser = toSessionUser({ id: 'u1', full_name: 'A', avatar_url: null, role: 'user', email: ' Private@Example.com ', phone: '1' });
  const emailHash = crypto.createHash('sha256').update('private@example.com').digest('hex');
  assert.deepEqual(publicUser, { id: 'u1', full_name: 'A', avatar_url: `https://www.gravatar.com/avatar/${emailHash}?s=80&d=404`, role: 'user' });
  assert.doesNotMatch(JSON.stringify(publicUser), /private@example\.com|"1"/i);
});

test('T15: allowed CORS origins are exact and reject deceptive or null origins', () => {
  assert.equal(isAllowedOrigin('https://good.example'), true);
  assert.equal(isAllowedOrigin('https://good.example.evil.com'), false);
  assert.equal(isAllowedOrigin('null'), false);
});

const accessFor = (role = 'user') => tokens.signAccess({ userId: 'u1', sessionId: 's1', role });

test('authenticate: live session returns user id, session id and role read from the DB', async () => {
  sessionModelRef.current = { findActiveWithUser: async () => ({ id: 's1', user_id: 'u1', role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z' }) };
  // Token ghi role admin nhưng DB đã hạ xuống user: phải tin DB
  assert.deepEqual(await sessions.authenticate(accessFor('admin')), { id: 'u1', sid: 's1', role: 'user' });
});

test('authenticate: revoked or expired session is rejected with SESSION_REVOKED', async () => {
  sessionModelRef.current = { findActiveWithUser: async () => null };
  await assert.rejects(sessions.authenticate(accessFor()), error => error.code === 'SESSION_REVOKED' && error.statusCode === 401);
});

test('authenticate: locked user is rejected even when the session row is still alive', async () => {
  sessionModelRef.current = { findActiveWithUser: async () => ({ id: 's1', user_id: 'u1', role: 'user', is_active: false }) };
  await assert.rejects(sessions.authenticate(accessFor()), error => error.statusCode === 401);
});

test('authenticate: broken token fails before touching the DB', async () => {
  let queried = false;
  sessionModelRef.current = { findActiveWithUser: async () => { queried = true; } };
  await assert.rejects(sessions.authenticate('not-a-jwt'), error => error.code === 'ACCESS_TOKEN_INVALID');
  assert.equal(queried, false);
});

test('changePassword: correct current password updates the hash and ends only the other sessions', async () => {
  const calls = [];
  authModelRef.current = {
    findCredentialsById: async () => ({ id: 'u1', password_hash: 'old-hash' }),
    updatePasswordHash: async (id, hash) => { calls.push(['update', id, hash]); },
  };
  hashRef.current = { compare: async (plain, hash) => plain === 'old-pass' && hash === 'old-hash', hash: async () => 'new-hash' };
  sessionModelRef.current = { revokeOthersForUser: async (userId, sessionId, reason) => { calls.push(['others', userId, sessionId, reason]); } };
  await auth.changePassword('u1', 's1', 'old-pass', 'new-password');
  assert.deepEqual(calls, [['update', 'u1', 'new-hash'], ['others', 'u1', 's1', 'password_changed']]);
});

test('changePassword: wrong current password changes nothing', async () => {
  let touched = false;
  authModelRef.current = { findCredentialsById: async () => ({ id: 'u1', password_hash: 'old-hash' }), updatePasswordHash: async () => { touched = true; } };
  hashRef.current = { compare: async () => false };
  sessionModelRef.current = { revokeOthersForUser: async () => { touched = true; } };
  await assert.rejects(auth.changePassword('u1', 's1', 'bad', 'new-password'), error => error.code === 'WRONG_CURRENT_PASSWORD' && error.statusCode === 400);
  assert.equal(touched, false);
});

test('changePassword: unknown user is not found', async () => {
  authModelRef.current = { findCredentialsById: async () => null };
  await assert.rejects(auth.changePassword('ghost', 's1', 'a', 'new-password'), error => error.code === 'USER_NOT_FOUND');
});

test('resetPassword: locked user cannot reset the password', async () => {
  let cleared = false;
  authModelRef.current = {
    findByResetToken: async () => ({ id: 'u1', is_active: false, reset_token_expires: new Date(Date.now() + 60000) }),
    updatePasswordHash: async () => { cleared = true; },
  };
  await assert.rejects(auth.resetPassword('raw', 'new-password'), error => error.code === 'ACCOUNT_LOCKED');
  assert.equal(cleared, false);
});

test.after(() => { Date.now = clock; });
