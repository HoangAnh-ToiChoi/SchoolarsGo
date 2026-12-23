// Đặc tả phân quyền: user A không được đụng dữ liệu user B; user thường không vào được admin/be.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  closeDb,
  createAdminClient,
  createClient,
  createScholarship,
  registerAdmin,
  registerUser,
  sql,
  startServer,
  stopServer,
} from './helpers/app.js';

let A;
let B;
let scholarship;

before(async () => {
  await startServer();
  A = await registerUser('authzA');
  B = await registerUser('authzB');
  scholarship = await createScholarship();
});

after(async () => {
  await stopServer();
  await closeDb();
});

describe('IDOR giữa hai người dùng', () => {
  it('B không đọc / sửa / xóa được đơn của A (404)', async () => {
    const created = await A.client.request('POST', '/api/applications', { body: { scholarship_id: scholarship.id } });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    const id = created.json.data.id;

    const read = await B.client.request('GET', `/api/applications/${id}`);
    const patch = await B.client.request('PATCH', `/api/applications/${id}`, { body: { notes: 'hacked' } });
    const del = await B.client.request('DELETE', `/api/applications/${id}`);
    assert.deepEqual([read.status, patch.status, del.status], [404, 404, 404]);

    const [row] = await sql('SELECT notes FROM applications WHERE id = $1', [id]);
    assert.notEqual(row.notes, 'hacked');
  });

  it('B không đánh dấu đọc được thông báo của A', async () => {
    const [n] = await sql(
      `INSERT INTO notifications (user_id, type, scholarship_id, milestone) VALUES ($1, 'deadline', $2, 7) RETURNING id`,
      [A.user.id, scholarship.id]
    );
    const res = await B.client.request('PATCH', `/api/notifications/${n.id}/read`);
    assert.equal(res.status, 404, JSON.stringify(res.json));
    const [row] = await sql('SELECT read_at FROM notifications WHERE id = $1', [n.id]);
    assert.equal(row.read_at, null);
  });

  it('B không xóa được tài liệu của A', async () => {
    const [d] = await sql(
      `INSERT INTO documents (user_id, type, file_name, file_url, file_size, mime_type)
       VALUES ($1, 'cv', 'a.pdf', 'http://x/documents/a.pdf', 10, 'application/pdf') RETURNING id`,
      [A.user.id]
    );
    const res = await B.client.request('DELETE', `/api/documents/${d.id}`);
    assert.equal(res.status, 404);
    const rows = await sql('SELECT id FROM documents WHERE id = $1', [d.id]);
    assert.equal(rows.length, 1);
  });

  it('B không kết thúc được phiên đăng nhập của A', async () => {
    const [s] = await sql('SELECT id FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL LIMIT 1', [A.user.id]);
    const res = await B.client.request('DELETE', `/api/auth/sessions/${s.id}`);
    assert.equal(res.status, 404, `status ${res.status}`);
    // Kiểm thẳng DB cho chắc, không chỉ dựa vào mã trả về
    const [after] = await sql('SELECT revoked_at FROM user_sessions WHERE id = $1', [s.id]);
    assert.equal(after.revoked_at, null, 'B đã thu hồi được phiên của A');
  });

  it('documents_used chỉ nhận tài liệu của chính mình', async () => {
    const [d] = await sql(
      `INSERT INTO documents (user_id, type, file_name, file_url, file_size, mime_type)
       VALUES ($1, 'cv', 'b.pdf', 'http://x/documents/b.pdf', 10, 'application/pdf') RETURNING id`,
      [B.user.id]
    );
    const s2 = await createScholarship();
    const created = await A.client.request('POST', '/api/applications', { body: { scholarship_id: s2.id } });
    const res = await A.client.request('PATCH', `/api/applications/${created.json.data.id}`, {
      body: { documents_used: [d.id] },
    });
    assert.ok(res.status >= 400, `nhận tài liệu của người khác: status ${res.status}`);
  });
});

describe('Quyền admin', () => {
  it('user thường đăng nhập admin/be bị từ chối; token web sinh viên không dùng được ở đó', async () => {
    const client = await createAdminClient();
    const login = await client.request('POST', '/api/auth/login', { body: { email: A.email, password: A.password } });
    assert.equal(login.status, 401, JSON.stringify(login.json));

    const studentToken = A.client.jar.get('accessToken');
    assert.ok(studentToken, 'không thấy cookie accessToken của web sinh viên');
    client.jar.set('adminAccessToken', studentToken);
    const stats = await client.request('GET', '/api/stats/summary');
    const promote = await client.request('PATCH', `/api/users/${A.user.id}/role`, { body: { role: 'admin' } });
    assert.deepEqual([stats.status, promote.status], [401, 401]);
  });

  it('server sinh viên không còn /api/admin', async () => {
    const res = await A.client.request('GET', '/api/admin/stats');
    assert.equal(res.status, 404);
  });

  it('chưa đăng nhập gọi admin/be bị 401', async () => {
    const client = await createAdminClient();
    const res = await client.request('GET', '/api/stats/summary');
    assert.equal(res.status, 401);
  });

  // Role đọc từ DB mỗi request nên hạ quyền có hiệu lực ngay
  it('admin bị hạ quyền: request kế tiếp mất quyền admin ngay, refresh cũng bị từ chối', async () => {
    const admin = await registerAdmin('demoted');
    const before = await admin.client.request('GET', '/api/stats/summary');
    assert.equal(before.status, 200, JSON.stringify(before.json));
    await sql(`UPDATE users SET role = 'user' WHERE email = $1`, [admin.email]);
    const beforeRefresh = await admin.client.request('GET', '/api/stats/summary');
    assert.equal(beforeRefresh.status, 403, 'hạ quyền chưa có hiệu lực ngay');
    const refresh = await admin.client.request('POST', '/api/auth/refresh');
    assert.equal(refresh.status, 401, 'refresh không đọc lại quyền từ DB');
  });

  it('tài khoản bị khóa: request kế tiếp bị 401 ngay, refresh bị từ chối và phiên bị thu hồi', async () => {
    const u = await registerUser('banned');
    await sql('UPDATE users SET is_active = false WHERE email = $1', [u.email]);
    const blocked = await u.client.request('GET', '/api/profile');
    assert.equal(blocked.status, 401, 'user bị khóa vẫn dùng được access token');
    const refresh = await u.client.request('POST', '/api/auth/refresh');
    assert.equal(refresh.status, 401, 'user bị khóa vẫn refresh được');
    const open = await sql('SELECT count(*)::int AS n FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL', [u.user.id]);
    assert.equal(open[0].n, 0, 'phiên của user bị khóa chưa bị thu hồi');
  });

  it('bộ lọc ?status=inactive của /api/users (admin/be) có tác dụng', async () => {
    const admin = await registerAdmin('filter');
    const banned = await registerUser('inactiveOne');
    await sql('UPDATE users SET is_active = false WHERE email = $1', [banned.email]);
    const res = await admin.client.request('GET', '/api/users?status=active&limit=50');
    assert.equal(res.status, 200, JSON.stringify(res.json));
    const list = res.json.data?.users || res.json.data || [];
    assert.ok(!list.some((x) => x.email === banned.email), 'user bị khóa vẫn có trong danh sách active');
  });

  it('payload đúng như form admin gửi được lưu đủ trường; xóa số tiền / hạn bằng null', async () => {
    const admin = await registerAdmin('formPayload');
    const created = await admin.client.request('POST', '/api/scholarships', {
      body: {
        title: `Form ${Date.now()}`, provider: 'P', country: 'Japan', degree: 'Master', language: 'English',
        coverage: 'Full', amount: 12500.5, deadline: '2027-03-01', summary: 'Mô tả', requirements: 'IELTS 6.5',
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    const read = async () => {
      const [row] = await sql(
        `SELECT language, coverage, amount::float AS amount, to_char(deadline, 'YYYY-MM-DD') AS day, summary, requirements
           FROM scholarships WHERE id = $1`,
        [created.json.data.id]
      );
      return row;
    };
    assert.deepEqual(await read(), {
      language: 'English', coverage: 'Full', amount: 12500.5, day: '2027-03-01', summary: 'Mô tả', requirements: 'IELTS 6.5',
    });

    const patched = await admin.client.request('PATCH', `/api/scholarships/${created.json.data.id}`, {
      body: { amount: null, deadline: null, requirements: '' },
    });
    assert.equal(patched.status, 200, JSON.stringify(patched.json));
    const after = await read();
    assert.deepEqual([after.amount, after.day, after.requirements, after.summary], [null, null, '', 'Mô tả']);
  });

  it('admin tạo học bổng thiếu country/degree nhận 400 (không 500)', async () => {
    const admin = await registerAdmin('creator');
    const res = await admin.client.request('POST', '/api/scholarships', {
      body: { title: `Thiếu nước ${Date.now()}`, provider: 'X' },
    });
    assert.equal(res.status, 400, `status ${res.status} ${JSON.stringify(res.json)}`);
  });
});
