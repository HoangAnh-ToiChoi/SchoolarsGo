import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

import { mockService, srcUrl } from './helpers/mockService.js';
import { LEGACY_NO_AUDIENCE_UNTIL_MS } from '~/constants/auth.js';

const modelRef = mockService(srcUrl('channels/models/channel.model.js'));
const { default: ticketService } = await import('~/channels/services/ticket.service.js');
const { default: tokenService } = await import('~/services/auth/token.service.js');

const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });

const withKey = () => {
  // PEM trong .env viết xuống dòng bằng \n
  process.env.REALTIME_SIGNING_PRIVATE_KEY = pem.replace(/\n/g, '\\n');
  process.env.REALTIME_SIGNING_KEY_ID = 'kid-test';
};
const withoutKey = () => {
  delete process.env.REALTIME_SIGNING_PRIVATE_KEY;
  delete process.env.REALTIME_SIGNING_KEY_ID;
};

test('issue: trả vé ES256 có kid, topic, aud authenticated, verify được bằng khóa công khai', async () => {
  withKey();
  modelRef.current = { findUserTopic: async () => 'abc-123' };

  const ticket = await ticketService.issue('u1');

  assert.equal(ticket.topic, 'user:abc-123');
  const { header } = jwt.decode(ticket.token, { complete: true });
  assert.equal(header.alg, 'ES256');
  assert.equal(header.kid, 'kid-test');

  const claims = jwt.verify(ticket.token, publicKey, { algorithms: ['ES256'], audience: 'authenticated' });
  assert.equal(claims.sub, 'u1');
  assert.equal(claims.role, 'authenticated');
  assert.equal(claims.topic, 'user:abc-123');
  assert.equal(new Date(ticket.expires_at).getTime(), claims.exp * 1000);
});

test('issue: người dùng chưa có kênh thì 404 CHANNEL_NOT_FOUND', async () => {
  withKey();
  modelRef.current = { findUserTopic: async () => null };

  await assert.rejects(ticketService.issue('u1'), { code: 'CHANNEL_NOT_FOUND', statusCode: 404 });
});

test('issue: thiếu khóa ký thì 404, không đụng DB', async () => {
  withoutKey();
  let asked = false;
  modelRef.current = { findUserTopic: async () => { asked = true; return 'abc'; } };

  await assert.rejects(ticketService.issue('u1'), { code: 'CHANNEL_NOT_FOUND' });
  assert.equal(asked, false);
});

test('token cũ chưa có aud vẫn được nhận trước mốc gỡ, token sai aud thì bị từ chối', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: LEGACY_NO_AUDIENCE_UNTIL_MS - 24 * 3600 * 1000 });

  const longLived = 10 * 365 * 24 * 3600; // đồng hồ giả chạy tới cuối tháng, token không được hết hạn trước đó
  const legacyAccess = jwt.sign({ sub: 'u1', sid: 's1', role: 'user' }, tokenService.accessSecret, { algorithm: 'HS256', expiresIn: longLived });
  assert.equal(tokenService.verifyAccess(legacyAccess).sub, 'u1');

  const wrongAud = jwt.sign({ sub: 'u1' }, tokenService.accessSecret, { algorithm: 'HS256', expiresIn: longLived, audience: 'authenticated' });
  assert.throws(() => tokenService.verifyAccess(wrongAud), { code: 'ACCESS_TOKEN_INVALID' });

  const legacyRefresh = jwt.sign({ sub: 'u1', sid: 's1' }, tokenService.refreshSecret, { algorithm: 'HS256', expiresIn: longLived });
  assert.equal(tokenService.verifyRefresh(legacyRefresh).sub, 'u1');
});

test('qua mốc gỡ nhánh cũ thì token không có aud bị từ chối', (t) => {
  const legacy = jwt.sign({ sub: 'u1', sid: 's1' }, tokenService.accessSecret, { algorithm: 'HS256', expiresIn: 10 * 365 * 24 * 3600 });
  t.mock.timers.enable({ apis: ['Date'], now: LEGACY_NO_AUDIENCE_UNTIL_MS + 24 * 3600 * 1000 });

  assert.throws(() => tokenService.verifyAccess(legacy), { code: 'ACCESS_TOKEN_INVALID' });
});

test('token mới mang aud riêng cho access và refresh', () => {
  const access = tokenService.signAccess({ userId: 'u1', sessionId: 's1', role: 'user' });
  const refresh = tokenService.signRefresh({ userId: 'u1', sessionId: 's1' });

  assert.equal(jwt.decode(access).aud, 'scholarsgo:access');
  assert.equal(jwt.decode(refresh).aud, 'scholarsgo:refresh');
});
