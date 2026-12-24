import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

const verifyRef = { current: null };
mock.module('google-auth-library', {
  namedExports: {
    OAuth2Client: class {
      async verifyIdToken(opts) {
        return verifyRef.current(opts);
      }
    },
  },
});

const authModelRef = mockService(srcUrl('models/auth/auth.model.js'));
const loginLockModelRef = mockService(srcUrl('models/auth/loginLock.model.js'));
const sessionModelRef = mockService(srcUrl('models/auth/session.model.js'));
const hashRef = mockService(srcUrl('utils/hash.js'));

const { default: googleAuth } = await import('~/services/auth/googleAuth.service.js');

const CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
const VALID_PAYLOAD = {
  sub: 'google-sub-123',
  email: ' User@Example.com ',
  email_verified: true,
  name: 'Nguyen Van A',
  picture: 'https://lh3.googleusercontent.com/avatar.png',
};

let calls;
beforeEach(() => {
  process.env.GOOGLE_CLIENT_ID = CLIENT_ID;
  calls = { updatedLink: null, updatedPassword: null, revoked: null, lockReset: null, lockFailure: 0, created: null, lastLogin: null, sessionStarted: null };

  verifyRef.current = async () => ({ getPayload: () => VALID_PAYLOAD });
  hashRef.current = {
    hash: async (plain) => `hashed:${plain}`,
    compare: async (plain, hash) => hash === `hashed:${plain}`,
  };
  loginLockModelRef.current = {
    addFailure: async () => {
      calls.lockFailure += 1;
      return { failed_login_count: calls.lockFailure, login_lock_level: 0 };
    },
    escalate: async () => null,
    reset: async (id) => { calls.lockReset = id; },
  };
  sessionModelRef.current = {
    createWithLimit: async (session) => { calls.sessionStarted = session; },
    revokeAllForUser: async (userId, reason) => { calls.revoked = { userId, reason }; },
  };
  authModelRef.current = {
    findByGoogleSub: async () => null,
    findGoogleCandidateByEmail: async () => null,
    findByEmailWithCredentials: async () => null,
    findSessionUserById: async (id) => ({ id, role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z' }),
    updateGoogleLink: async (id, changes) => {
      calls.updatedLink = { id, changes };
      return { id, email: 'user@example.com', full_name: 'Nguyen Van A', avatar_url: changes.avatar_url ?? null, role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z', google_sub: changes.google_sub };
    },
    updatePasswordHash: async (id, hash) => { calls.updatedPassword = { id, hash }; },
    createGoogleUser: async (payload) => {
      calls.created = payload;
      return { id: 'u-new', email: payload.email, full_name: payload.fullName, avatar_url: payload.avatarUrl, role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z', google_sub: payload.googleSub };
    },
    updateLastLogin: async (id) => { calls.lastLogin = id; },
  };
});

test('thiếu GOOGLE_CLIENT_ID trả 503 GOOGLE_NOT_CONFIGURED', async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  await assert.rejects(googleAuth.login('cred'), (err) => err.statusCode === 503 && err.code === 'GOOGLE_NOT_CONFIGURED');
});

test('ID token không hợp lệ hoặc email chưa xác minh trả 401 GOOGLE_TOKEN_INVALID', async () => {
  verifyRef.current = async () => { throw new Error('invalid signature'); };
  await assert.rejects(googleAuth.login('bad-token'), (err) => err.statusCode === 401 && err.code === 'GOOGLE_TOKEN_INVALID');

  verifyRef.current = async () => ({ getPayload: () => ({ ...VALID_PAYLOAD, email_verified: false }) });
  await assert.rejects(googleAuth.login('unverified'), (err) => err.statusCode === 401 && err.code === 'GOOGLE_TOKEN_INVALID');
});

test('tài khoản đã nối Google: cập nhật ảnh và mở phiên', async () => {
  authModelRef.current.findByGoogleSub = async (sub) => ({
    id: 'u1', email: 'user@example.com', full_name: 'Nguyen Van A', role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z', google_sub: sub,
  });

  const result = await googleAuth.login('cred', 'Chrome/Windows');
  assert.equal(result.user.id, 'u1');
  assert.equal(calls.updatedLink.changes.avatar_url, VALID_PAYLOAD.picture);
  assert.equal(calls.lastLogin, 'u1');
  assert.equal(calls.sessionStarted.userId, 'u1');
});

test('tài khoản bị khóa (đã nối hoặc cùng email) bị chặn 403 ACCOUNT_LOCKED mà không ghi DB', async () => {
  authModelRef.current.findByGoogleSub = async () => ({ id: 'u1', is_active: false, google_sub: 'google-sub-123' });
  await assert.rejects(googleAuth.login('cred'), (err) => err.statusCode === 403 && err.code === 'ACCOUNT_LOCKED');
  assert.equal(calls.updatedLink, null);

  authModelRef.current.findByGoogleSub = async () => null;
  authModelRef.current.findGoogleCandidateByEmail = async () => ({ id: 'u2', is_active: false, email_verified_at: null, google_sub: null });
  await assert.rejects(googleAuth.login('cred'), (err) => err.statusCode === 403 && err.code === 'ACCOUNT_LOCKED');
  assert.equal(calls.updatedPassword, null);
  assert.equal(calls.revoked, null);
  assert.equal(calls.updatedLink, null);
});

test('email đã nối tài khoản Google khác trả 409 GOOGLE_ACCOUNT_MISMATCH', async () => {
  authModelRef.current.findGoogleCandidateByEmail = async () => ({ id: 'u2', is_active: true, google_sub: 'other-sub' });
  await assert.rejects(googleAuth.login('cred'), (err) => err.statusCode === 409 && err.code === 'GOOGLE_ACCOUNT_MISMATCH');
});

test('tài khoản cùng email chưa xác minh: đổi mật khẩu ngẫu nhiên, thu hồi phiên cũ và nối Google', async () => {
  authModelRef.current.findGoogleCandidateByEmail = async () => ({ id: 'u3', is_active: true, email_verified_at: null, google_sub: null });

  const result = await googleAuth.login('cred', 'Chrome/Windows');
  assert.equal(result.user.id, 'u3');
  assert.equal(calls.updatedPassword.id, 'u3');
  assert.deepEqual(calls.revoked, { userId: 'u3', reason: 'google_linked' });
  assert.equal(calls.updatedLink.changes.google_sub, 'google-sub-123');
  assert.ok(calls.updatedLink.changes.email_verified_at);
});

test('tài khoản đã xác minh nối lần đầu: thiếu password báo 409, sai password báo 401, đúng password thì nối', async () => {
  const verifiedUser = { id: 'u4', email: 'user@example.com', is_active: true, email_verified_at: '2026-01-01T00:00:00Z', google_sub: null, password_hash: 'hashed:secret123', failed_login_count: 0, login_lock_level: 0 };
  authModelRef.current.findGoogleCandidateByEmail = async () => verifiedUser;
  authModelRef.current.findByEmailWithCredentials = async () => verifiedUser;

  await assert.rejects(googleAuth.login('cred'), (err) => err.statusCode === 409 && err.code === 'GOOGLE_LINK_PASSWORD_REQUIRED' && err.details?.email === 'user@example.com');
  await assert.rejects(googleAuth.login('cred', null, 'wrong-pass'), (err) => err.statusCode === 401 && err.code === 'INVALID_CREDENTIALS');
  assert.equal(calls.lockFailure, 1);

  const result = await googleAuth.login('cred', 'Chrome/Windows', 'secret123');
  assert.equal(result.user.id, 'u4');
  assert.equal(calls.lockReset, 'u4');
  assert.equal(calls.updatedLink.changes.google_sub, 'google-sub-123');
});

test('email chưa có tài khoản: tạo người dùng mới với google_sub và mở phiên', async () => {
  const result = await googleAuth.login('cred', 'Chrome/Windows');
  assert.equal(result.user.id, 'u-new');
  assert.equal(calls.created.email, 'user@example.com');
  assert.equal(calls.created.googleSub, 'google-sub-123');
  assert.equal(calls.lastLogin, 'u-new');
  assert.equal(calls.sessionStarted.userId, 'u-new');
});
