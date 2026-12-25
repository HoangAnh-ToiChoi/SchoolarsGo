import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { Router } from 'express';

import { mockService, srcUrl } from './helpers/mockService.js';
import validate from '~/middlewares/validate.js';
import { recommendSchema } from '~/validations/recommend/recommend.validation.js';
import { AppError, recommend } from '~/constants/errors.js';
import { createJsonApp, withServer, requestJson } from './helpers/http.js';

// Controller dùng bản service xuất sẵn nên phải giả lập module trước khi nạp controller
const serviceRef = mockService(new URL('../../src/services/recommend/recommend.service.js', import.meta.url).href);
// Middleware auth hỏi DB xem phiên còn sống không: giả lập phiên của người dùng trong token
const sessionModelRef = mockService(srcUrl('models/auth/session.model.js'));
sessionModelRef.current = { findActiveWithUser: async () => ({ id: 'contract-session-1', user_id: 'user-123', role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z' }) };
const { auth } = await import('~/middlewares/auth.js');
const { default: controller } = await import('~/controllers/recommend/recommend.controller.js');

process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'contract-access-secret-at-least-32-chars';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'contract-refresh-secret-at-least-32-chars';

const buildToken = () =>
  jwt.sign({ sub: 'user-123', sid: 'contract-session-1', role: 'user' }, process.env.JWT_ACCESS_SECRET, { algorithm: 'HS256' });

const buildApp = (service) => {
  serviceRef.current = service;
  const router = Router();
  router.post('/', auth, validate(recommendSchema), controller.recommend);

  return createJsonApp((app) => {
    app.use('/api/recommend', router);
  });
};

test('POST /api/recommend requires authentication', async () => {
  const app = buildApp({
    recommend: async () => [],
  });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, '/api/recommend', {
      method: 'POST',
      body: { top_n: 5 },
    });

    assert.equal(response.status, 401);
    assert.equal(response.json.success, false);
  });
});

test('POST /api/recommend validates top_n contract', async () => {
  const app = buildApp({
    recommend: async () => [],
  });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, '/api/recommend', {
      method: 'POST',
      token: buildToken(),
      body: { top_n: 99 },
    });

    assert.equal(response.status, 400);
    assert.equal(response.json.success, false);
    assert.equal(response.json.message, 'Dữ liệu không hợp lệ');
    assert.equal(response.json.errors[0].field, 'top_n');
  });
});

test('POST /api/recommend passes authenticated user and returns success contract', async () => {
  const calls = [];
  const app = buildApp({
    recommend: async (userId, topN) => {
      calls.push({ userId, topN });
      return [{ scholarship: { id: 'sch-1', title: 'Test Scholarship' }, match_score: 0.8 }];
    },
  });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, '/api/recommend', {
      method: 'POST',
      token: buildToken(),
      body: { top_n: 7 },
    });

    assert.equal(response.status, 200);
    assert.equal(response.json.success, true);
    assert.equal(response.json.data[0].scholarship.title, 'Test Scholarship');
    assert.deepEqual(calls, [{ userId: 'user-123', topN: 7 }]);
  });
});

test('POST /api/recommend surfaces operational profile errors cleanly', async () => {
  const app = buildApp({
    recommend: async () => {
      throw new AppError(recommend.PROFILE_INCOMPLETE);
    },
  });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, '/api/recommend', {
      method: 'POST',
      token: buildToken(),
      body: {},
    });

    assert.equal(response.status, 400);
    assert.equal(response.json.success, false);
    assert.match(response.json.message, /bổ sung thêm GPA/i);
  });
});
