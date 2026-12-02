// Nhắc hạn trên DB thật (Supabase local, migration 020): lưu → nháp → nộp, dời hạn, chống trùng new_match.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { closeDb, createScholarship, registerUser, sql, startServer, stopServer } from './helpers/app.js';
import notificationModel from '~/models/notification.model.js';
import notificationService from '~/services/notification.service.js';
import { addDays, vnToday } from '~/utils/deadline.js';

const dayIn = (days) => addDays(vnToday(), days);
const bell = async (user) => {
  const res = await user.client.request('GET', '/api/notifications');
  assert.equal(res.status, 200, JSON.stringify(res.json));
  return res.json.data.filter((item) => item.type === 'deadline');
};

before(async () => {
  await startServer();
});

after(async () => {
  await stopServer();
  await closeDb();
});

describe('Nhắc hạn theo trạng thái hiện tại', () => {
  it('lưu → tạo nháp → nộp: nhắc chuyển sang đơn rồi ẩn, job không tạo mốc mới', async () => {
    const U = await registerUser('remindSeq');
    const s = await createScholarship({ deadline: dayIn(10) });
    await U.client.request('POST', `/api/saved/${s.id}`);
    await notificationService.generateDeadlineReminders({ userId: U.user.id });
    assert.deepEqual((await bell(U)).map((n) => [n.scholarship.id, n.application_id]), [[s.id, null]]);

    const created = await U.client.request('POST', '/api/applications', { body: { scholarship_id: s.id } });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    const appId = created.json.data.id;
    assert.deepEqual((await bell(U)).map((n) => n.application_id), [appId]);

    const submitted = await U.client.request('PATCH', `/api/applications/${appId}`, { body: { status: 'submitted' } });
    assert.equal(submitted.status, 200, JSON.stringify(submitted.json));
    assert.deepEqual(await bell(U), []);

    const [{ total: before }] = await sql('SELECT count(*)::int AS total FROM notifications WHERE user_id = $1', [U.user.id]);
    await notificationService.generateDeadlineReminders({ userId: U.user.id });
    const [{ total: afterJob }] = await sql('SELECT count(*)::int AS total FROM notifications WHERE user_id = $1', [U.user.id]);
    assert.equal(afterJob, before);
  });

  it('dời hạn: mốc của hạn cũ ẩn, mở chuông có mốc theo ngày hạn mới', async () => {
    const U = await registerUser('remindMove');
    const s = await createScholarship({ deadline: dayIn(5) });
    await U.client.request('POST', `/api/saved/${s.id}`);
    assert.deepEqual((await bell(U)).map((n) => n.milestone), [7]);

    await sql('UPDATE scholarships SET deadline = $1 WHERE id = $2', [dayIn(12), s.id]);
    const items = await bell(U);
    assert.deepEqual(items.map((n) => [n.milestone, n.days_left]), [[14, 12]]);
    const rows = await sql(
      `SELECT to_char(deadline_day, 'YYYY-MM-DD') AS day FROM notifications WHERE user_id = $1 AND type = 'deadline' ORDER BY day`,
      [U.user.id]
    );
    assert.deepEqual(rows.map((r) => r.day), [dayIn(5), dayIn(12)]);
  });

  it('new_match (deadline_day NULL) ghi hai lần vẫn một dòng (UNIQUE NULLS NOT DISTINCT)', async () => {
    const U = await registerUser('remindMatch');
    const s = await createScholarship({});
    const row = { user_id: U.user.id, type: 'new_match', scholarship_id: s.id, milestone: 0 };
    await notificationModel.insertIgnoreDuplicates([row]);
    await notificationModel.insertIgnoreDuplicates([row]);
    const found = await sql(`SELECT id FROM notifications WHERE user_id = $1 AND type = 'new_match'`, [U.user.id]);
    assert.equal(found.length, 1);
  });
});
