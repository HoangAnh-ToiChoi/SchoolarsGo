// Đặc tả xét điều kiện trên DB thật: model đọc đúng tên cột (profiles, scholarships), học bổng đã tắt → 404.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  closeDb,
  createClient,
  createScholarship,
  registerAdmin,
  registerUser,
  startServer,
  stopServer,
} from './helpers/app.js';

let user;

const eligibilityUrl = (scholarshipId) => `/api/scholarships/${scholarshipId}/eligibility`;
const checkOf = (res, criterion) => res.json.data.checks.find(check => check.criterion === criterion);

before(async () => {
  await startServer();
  user = await registerUser('eligibility');
});

after(async () => {
  await stopServer();
  await closeDb();
});

describe('GET /api/scholarships/:id/eligibility', () => {
  it('chưa đăng nhập thì 401', async () => {
    const scholarship = await createScholarship();

    const res = await createClient().request('GET', eligibilityUrl(scholarship.id));

    assert.equal(res.status, 401);
  });

  it('đọc hồ sơ đã lưu (GPA thang 10, TOEFL) và cột yêu cầu của học bổng: đạt / thiếu / chưa rõ', async () => {
    const saved = await user.client.request('PUT', '/api/profile', {
      body: {
        gpa: 8.5, gpa_scale: 10, target_degree: 'Master', nationality: 'vn', birth_year: 2000,
        certificates: [{ type: 'TOEFL iBT', score: 100 }],
      },
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    const scholarship = await createScholarship({
      degree: 'Master', degree_source: 'admin', min_gpa: 3.5, min_ielts: 6.5, eligible_nationalities: ['VN'],
    });

    const res = await user.client.request('GET', eligibilityUrl(scholarship.id));

    assert.equal(res.status, 200, JSON.stringify(res.json));
    const statuses = Object.fromEntries(res.json.data.checks.map(check => [check.criterion, check.status]));
    assert.deepEqual(statuses, { degree: 'pass', gpa: 'fail', ielts: 'pass', nationality: 'pass', maxAge: 'unknown' });
    assert.equal(res.json.data.overall, 'ineligible');
  });

  it('admin nhập quốc tịch / tuổi tối đa qua API, xét điều kiện đọc lại được; người dùng xóa quốc tịch thì về Chưa rõ', async () => {
    const admin = await registerAdmin('eligibilityAdmin');
    const created = await admin.client.request('POST', '/api/admin/scholarships', {
      body: {
        title: `Điều kiện ${Date.now()}`, provider: 'X', country: 'Japan', degree: 'Master',
        eligible_nationalities: ['vn', 'la'], max_age: 20,
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    assert.deepEqual(created.json.data.eligible_nationalities, ['VN', 'LA']);
    await user.client.request('PUT', '/api/profile', { body: { nationality: 'VN', birth_year: 2000 } });
    const url = eligibilityUrl(created.json.data.id);

    const filled = await user.client.request('GET', url);

    assert.equal(checkOf(filled, 'nationality').status, 'pass');
    assert.equal(checkOf(filled, 'maxAge').status, 'fail');

    const cleared = await user.client.request('PUT', '/api/profile', { body: { nationality: null } });
    assert.equal(cleared.status, 200, JSON.stringify(cleared.json));
    const emptied = await user.client.request('GET', url);

    assert.deepEqual(checkOf(emptied, 'nationality'), { criterion: 'nationality', status: 'unknown', need: 'VN, LA', have: null });
  });

  it('học bổng đã tắt thì 404 như trang chi tiết', async () => {
    const scholarship = await createScholarship({ is_active: false });

    const res = await user.client.request('GET', eligibilityUrl(scholarship.id));

    assert.equal(res.status, 404);
  });
});
