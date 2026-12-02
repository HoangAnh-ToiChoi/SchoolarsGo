// Đặc tả trên Supabase local: hạn nộp là NGÀY lịch VN (018) và từ vựng chuẩn nước / mức tài trợ (019).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { closeDb, createClient, createScholarship, registerAdmin, registerUser, sql, startServer, stopServer } from './helpers/app.js';
import { addDays, vnToday } from '~/utils/deadline.js';

const run = promisify(execFile);
const BACKEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const migrate = () => run(process.execPath, ['scripts/migrate.js', '--env=.env.none'], { cwd: BACKEND_DIR, env: process.env });

const tag = (label) => `ItDeadline ${label} ${Date.now()} ${Math.random()}`;
const idsOf = (res) => (res.json?.data || []).map((x) => x.id);
const search = (title, extra = '') => createClient().request('GET', `/api/scholarships?search=${encodeURIComponent(title)}${extra}`);

before(async () => {
  await startServer();
});

after(async () => {
  await stopServer();
  await closeDb();
});

describe('Hạn nộp là ngày lịch VN', () => {
  it('hạn hôm nay (dạng chuẩn 00:00 và dạng cũ 23:59:59) vẫn hiện; hạn hôm qua thì ẩn', async () => {
    const today = vnToday();
    const yesterday = addDays(today, -1);
    const cases = [
      { deadline: `${today} 00:00:00`, visible: true },
      { deadline: `${today} 23:59:59`, visible: true },
      { deadline: `${yesterday} 00:00:00`, visible: false },
      { deadline: `${yesterday} 23:59:59`, visible: false },
    ];
    for (const { deadline, visible } of cases) {
      const s = await createScholarship({ title: tag(deadline), deadline });
      const res = await search(s.title);
      assert.equal(res.status, 200, JSON.stringify(res.json));
      assert.equal(idsOf(res).includes(s.id), visible, deadline);
    }
  });

  it('không tạo được đơn cho học bổng còn bật nhưng đã quá ngày hạn VN (SCHOLARSHIP_CLOSED)', async () => {
    const U = await registerUser('deadlineClosed');
    const closed = await createScholarship({ title: tag('closed'), deadline: addDays(vnToday(), -1) });
    const res = await U.client.request('POST', '/api/applications', { body: { scholarship_id: closed.id } });
    assert.equal(res.status, 400, JSON.stringify(res.json));
    assert.equal(res.json.code, 'SCHOLARSHIP_CLOSED');
    const open = await createScholarship({ title: tag('lastDay'), deadline: vnToday() });
    const ok = await U.client.request('POST', '/api/applications', { body: { scholarship_id: open.id } });
    assert.equal(ok.status, 201, JSON.stringify(ok.json));
  });
});

describe('Từ vựng chuẩn', () => {
  it('admin gõ "UK" / "Tuition Only" → lưu tên chuẩn; lọc Tuition và lọc "UK" đều thấy', async () => {
    const admin = await registerAdmin('vocab');
    const title = tag('vocab');
    const created = await admin.client.request('POST', '/api/admin/scholarships', {
      body: { title, provider: 'X', country: 'UK', degree: 'Any', coverage: 'Tuition Only' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    const [row] = await sql('SELECT country, coverage FROM scholarships WHERE id = $1', [created.json.data.id]);
    assert.deepEqual({ ...row }, { country: 'United Kingdom', coverage: 'Tuition' });
    assert.ok(idsOf(await search(title, '&coverage=Tuition')).includes(created.json.data.id));
    assert.ok(idsOf(await search(title, '&country=UK')).includes(created.json.data.id));
    assert.ok(idsOf(await search(title, '&degree=Master')).includes(created.json.data.id), 'lọc Master gồm học bổng Any');
  });
});

describe('Migration 018 / 019 trên dữ liệu cũ', () => {
  it('đưa hạn cũ về ngày VN 00:00, đưa nước / mức tài trợ về giá trị chuẩn; chạy lại không đổi gì thêm', async () => {
    const rows = {
      utc: await createScholarship({ title: tag('utc'), deadline: '2030-12-10 23:59:59', source_url: `https://it.test/${Date.now()}/a` }),
      plus7: await createScholarship({ title: tag('plus7'), deadline: '2030-12-11 06:59:59', source_url: `https://it.test/${Date.now()}/b` }),
      adminIso: await createScholarship({ title: tag('adminIso'), deadline: '2030-12-09 17:00:00' }),
      canonical: await createScholarship({ title: tag('canonical'), deadline: '2030-12-10 00:00:00', country: 'Việt Nam', coverage: 'Tuition Only' }),
    };
    const ids = Object.values(rows).map((r) => r.id);
    const read = () => sql(
      `SELECT id, to_char(deadline, 'YYYY-MM-DD HH24:MI:SS') AS deadline, country, coverage FROM scholarships WHERE id = ANY($1)`,
      [ids]
    );
    for (let pass = 0; pass < 2; pass++) {
      await sql(`DELETE FROM schema_migrations WHERE name IN ('018_deadlineDay.sql', '019_scholarshipVocabulary.sql')`);
      await migrate();
      const after = await read();
      for (const row of after) assert.equal(row.deadline, '2030-12-10 00:00:00', `lượt ${pass + 1}: ${row.id}`);
      const canonical = after.find((row) => row.id === rows.canonical.id);
      assert.deepEqual([canonical.country, canonical.coverage], ['Vietnam', 'Tuition']);
    }
  });
});
