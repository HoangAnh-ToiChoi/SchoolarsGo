import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

import { mockService, srcUrl } from './helpers/mockService.js';
import { createJsonApp, withServer, requestJson } from './helpers/http.js';
import { AppError, scholarship } from '~/constants/errors.js';

// Controller dùng bản eligibility.service xuất sẵn: giả lập trước khi nạp router thật của /scholarships
const serviceRef = mockService(srcUrl('services/eligibility/eligibility.service.js'));
// Middleware auth hỏi DB xem phiên còn sống không: giả lập phiên của người dùng trong token
const sessionModelRef = mockService(srcUrl('models/auth/session.model.js'));
sessionModelRef.current = { findActiveWithUser: async () => ({ id: 'session-1', user_id: 'user-123', role: 'user', is_active: true, email_verified_at: '2026-01-01T00:00:00Z' }) };
const { default: scholarshipsRouter } = await import('~/routes/scholarships.routes.js');

const SCHOLARSHIP_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const URL_PATH = `/api/scholarships/${SCHOLARSHIP_ID}/eligibility`;
const RESULT = { overall: 'unknown', checks: [{ criterion: 'gpa', status: 'unknown', need: '3.0/4', have: null }] };

const buildToken = () =>
  jwt.sign({ sub: 'user-123', sid: 'session-1', role: 'user' }, process.env.JWT_ACCESS_SECRET, { algorithm: 'HS256' });

function buildApp(service) {
  serviceRef.current = service;
  return createJsonApp((app) => app.use('/api/scholarships', scholarshipsRouter));
}

test('GET /api/scholarships/:id/eligibility: chưa đăng nhập thì 401', async () => {
  const app = buildApp({ checkScholarship: async () => RESULT });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, URL_PATH);

    assert.equal(response.status, 401);
    assert.equal(response.json.success, false);
  });
});

test('GET /api/scholarships/:id/eligibility: id không phải UUID (kể cả slug) thì 400 VALIDATION_ERROR', async () => {
  const app = buildApp({ checkScholarship: async () => RESULT });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, '/api/scholarships/chevening-scholarship/eligibility', { token: buildToken() });

    assert.equal(response.status, 400);
    assert.equal(response.json.error, 'VALIDATION_ERROR');
    assert.equal(response.json.errors[0].field, 'id');
  });
});

test('GET /api/scholarships/:id/eligibility: không tìm thấy học bổng thì 404', async () => {
  const app = buildApp({
    checkScholarship: async () => {
      throw new AppError(scholarship.NOT_FOUND);
    },
  });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, URL_PATH, { token: buildToken() });

    assert.equal(response.status, 404);
    assert.equal(response.json.code, 'SCHOLARSHIP_NOT_FOUND');
  });
});

test('GET /api/scholarships/:id/eligibility: truyền user từ token + id, trả { overall, checks }', async () => {
  const calls = [];
  const app = buildApp({
    checkScholarship: async (userId, scholarshipId) => {
      calls.push([userId, scholarshipId]);
      return RESULT;
    },
  });

  await withServer(app, async ({ baseUrl }) => {
    const response = await requestJson(baseUrl, URL_PATH, { token: buildToken() });

    assert.equal(response.status, 200);
    assert.equal(response.json.success, true);
    assert.deepEqual(response.json.data, RESULT);
  });
  assert.deepEqual(calls, [['user-123', SCHOLARSHIP_ID]]);
});
