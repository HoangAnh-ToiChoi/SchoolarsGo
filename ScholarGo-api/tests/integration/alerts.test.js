// Đặc tả theo dõi bộ lọc: CRUD, 409, IDOR, job báo học bổng mới chạy trên DB thật (Supabase local).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  closeDb,
  createClient,
  createScholarship,
  registerAdmin,
  registerUser,
  sql,
  startServer,
  stopServer,
} from './helpers/app.js';
import notificationPipelineService from '~/services/notificationPipeline.service.js';
import { alert as alertErrors } from '~/constants/errors.js';
import { ALERT_MAX_PER_USER, ALERT_WEEKLY_LIMIT } from '~/constants/alert.js';

let A;
let B;
let admin;
let counter = 0;

// Quốc gia riêng cho từng test để bộ lọc chỉ khớp học bổng do test đó tạo
const uniqueCountry = (tag) => {
  counter += 1;
  return `Zq${tag}${Date.now().toString(36)}${counter}x`;
};

const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const follow = (user, filters) => user.client.request('POST', '/api/alerts', { body: { filters } });

const newMatchRows = (userId, alertId) =>
  sql(`SELECT scholarship_id, alert_id FROM notifications WHERE user_id = $1 AND type = 'new_match' AND alert_id = $2`, [userId, alertId]);

const sleepThenRun = async () => {
  await pause(30);
  return notificationPipelineService.runScheduled();
};

before(async () => {
  await startServer();
  A = await registerUser('alertA');
  B = await registerUser('alertB');
  admin = await registerAdmin('alertAdmin');
});

after(async () => {
  await stopServer();
  await closeDb();
});

describe('CRUD theo dõi', () => {
  it('chưa đăng nhập bị 401', async () => {
    const anon = createClient();
    const list = await anon.request('GET', '/api/alerts');
    const create = await anon.request('POST', '/api/alerts', { body: { filters: { country: 'Japan' } } });
    assert.deepEqual([list.status, create.status], [401, 401]);
  });

  it('tạo, xem, tắt, bật lại, xóa', async () => {
    const user = await registerUser('crud');
    const filters = { country: uniqueCountry('crud'), degree: 'Master' };
    const created = await follow(user, filters);
    assert.equal(created.status, 201, JSON.stringify(created.json));
    const { id } = created.json.data;
    assert.deepEqual(created.json.data.filters, filters);
    assert.equal(created.json.data.enabled, true);

    const listed = await user.client.request('GET', '/api/alerts');
    assert.equal(listed.status, 200);
    assert.deepEqual(listed.json.data.map((a) => a.id), [id]);

    const [initial] = await sql('SELECT enabled_at FROM scholarship_alerts WHERE id = $1', [id]);
    const off = await user.client.request('PATCH', `/api/alerts/${id}`, { body: { enabled: false } });
    assert.equal(off.status, 200, JSON.stringify(off.json));
    assert.equal(off.json.data.enabled, false);
    const [afterOff] = await sql('SELECT enabled_at FROM scholarship_alerts WHERE id = $1', [id]);
    assert.equal(afterOff.enabled_at.getTime(), initial.enabled_at.getTime(), 'tắt không dời enabled_at');

    await pause(20);
    const on = await user.client.request('PATCH', `/api/alerts/${id}`, { body: { enabled: true } });
    assert.equal(on.json.data.enabled, true);
    const [afterOn] = await sql('SELECT enabled_at FROM scholarship_alerts WHERE id = $1', [id]);
    assert.ok(afterOn.enabled_at.getTime() > initial.enabled_at.getTime(), 'bật lại dời enabled_at tới hiện tại');

    const removed = await user.client.request('DELETE', `/api/alerts/${id}`);
    assert.equal(removed.status, 200, JSON.stringify(removed.json));
    const rows = await sql('SELECT id FROM scholarship_alerts WHERE id = $1', [id]);
    assert.equal(rows.length, 0);
  });

  it('danh sách chỉ có theo dõi của chính mình', async () => {
    const mine = await follow(A, { country: uniqueCountry('mine') });
    const theirs = await follow(B, { country: uniqueCountry('theirs') });
    const list = await A.client.request('GET', '/api/alerts');
    const ids = list.json.data.map((a) => a.id);
    assert.ok(ids.includes(mine.json.data.id));
    assert.ok(!ids.includes(theirs.json.data.id));
  });

  it('đầu vào sai nhận 400 VALIDATION_ERROR', async () => {
    const bodies = [
      { filters: {} },
      { filters: { search: '   ' } },
      { filters: { min_gpa: 0 } },
      { filters: { degree: 'Tiến sĩ' } },
      { filters: { country: '%' } },
      { filters: { country: 'a'.repeat(101) } },
      { filters: { country: true } },
      { filters: { country: 'Jap\u0000an' } },
      {},
    ];
    for (const body of bodies) {
      const res = await A.client.request('POST', '/api/alerts', { body });
      assert.equal(res.status, 400, `${JSON.stringify(body)} → ${res.status}`);
    }
    const badId = await A.client.request('PATCH', '/api/alerts/khong-phai-uuid', { body: { enabled: false } });
    const badEnabled = await A.client.request('PATCH', '/api/alerts/3f2b8c1e-5d4a-4b6f-9a1e-0c2d3e4f5a6b', { body: { enabled: 'yes' } });
    assert.deepEqual([badId.status, badEnabled.status], [400, 400]);
  });

  it('khóa lạ bị bỏ, không lưu vào DB', async () => {
    const user = await registerUser('strip');
    const country = uniqueCountry('strip');
    const res = await follow(user, { country, scope: 'domestic', page: 2 });
    assert.equal(res.status, 201, JSON.stringify(res.json));
    assert.deepEqual(res.json.data.filters, { country });
  });
});

describe('Trùng và giới hạn (409)', () => {
  it('trùng bộ lọc (khác thứ tự khóa) → 409 ALERT_ALREADY_EXISTS', async () => {
    const user = await registerUser('dup');
    const country = uniqueCountry('dup');
    const first = await user.client.request('POST', '/api/alerts', { body: { filters: { country, degree: 'Master' } } });
    assert.equal(first.status, 201, JSON.stringify(first.json));
    const second = await user.client.request('POST', '/api/alerts', { body: { filters: { degree: 'Master', country } } });
    assert.equal(second.status, 409, JSON.stringify(second.json));
    assert.equal(second.json.error, alertErrors.ALREADY_EXISTS.code);
    const rows = await sql('SELECT id FROM scholarship_alerts WHERE user_id = $1', [user.user.id]);
    assert.equal(rows.length, 1);
  });

  it('đủ 5 thì cái thứ 6 → 409 ALERT_LIMIT_REACHED; trùng cái có sẵn vẫn là ALERT_ALREADY_EXISTS; tắt vẫn tính', async () => {
    const user = await registerUser('limit');
    const countries = Array.from({ length: ALERT_MAX_PER_USER }, (_, i) => uniqueCountry(`lim${i}`));
    const ids = [];
    for (const country of countries) {
      const res = await follow(user, { country });
      assert.equal(res.status, 201, JSON.stringify(res.json));
      ids.push(res.json.data.id);
    }
    await user.client.request('PATCH', `/api/alerts/${ids[0]}`, { body: { enabled: false } });

    const over = await follow(user, { country: uniqueCountry('over') });
    assert.equal(over.status, 409, JSON.stringify(over.json));
    assert.equal(over.json.error, alertErrors.LIMIT_REACHED.code);

    const dup = await follow(user, { country: countries[1] });
    assert.equal(dup.status, 409);
    assert.equal(dup.json.error, alertErrors.ALREADY_EXISTS.code);

    await user.client.request('DELETE', `/api/alerts/${ids[1]}`);
    const again = await follow(user, { country: uniqueCountry('again') });
    assert.equal(again.status, 201, 'xóa bớt thì tạo lại được');
  });

  it('12 yêu cầu song song với bộ lọc khác nhau: đúng 5 cái 201, DB còn đúng 5 dòng (trigger chặn)', async () => {
    const user = await registerUser('race');
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) => follow(user, { country: uniqueCountry(`race${i}`) }))
    );
    const statuses = results.map((r) => r.status);
    assert.equal(statuses.filter((s) => s === 201).length, ALERT_MAX_PER_USER, statuses.join(','));
    assert.ok(statuses.every((s) => s === 201 || s === 409), statuses.join(','));
    const rows = await sql('SELECT id FROM scholarship_alerts WHERE user_id = $1', [user.user.id]);
    assert.equal(rows.length, ALERT_MAX_PER_USER);
  });

  it('hai yêu cầu song song cùng bộ lọc: một 201, một 409, DB một dòng', async () => {
    const user = await registerUser('sameRace');
    const filters = { country: uniqueCountry('same') };
    const results = await Promise.all([follow(user, filters), follow(user, filters)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    const rows = await sql('SELECT id FROM scholarship_alerts WHERE user_id = $1', [user.user.id]);
    assert.equal(rows.length, 1);
  });
});

describe('IDOR giữa hai người dùng', () => {
  it('B không tắt / xóa được theo dõi của A (404 ALERT_NOT_FOUND), id không tồn tại cũng 404', async () => {
    const created = await follow(A, { country: uniqueCountry('idor') });
    const { id } = created.json.data;
    const patch = await B.client.request('PATCH', `/api/alerts/${id}`, { body: { enabled: false } });
    const del = await B.client.request('DELETE', `/api/alerts/${id}`);
    const missing = await B.client.request('DELETE', '/api/alerts/3f2b8c1e-5d4a-4b6f-9a1e-0c2d3e4f5a6b');
    assert.deepEqual([patch.status, del.status, missing.status], [404, 404, 404]);
    assert.equal(patch.json.error, alertErrors.NOT_FOUND.code);
    const [row] = await sql('SELECT enabled FROM scholarship_alerts WHERE id = $1', [id]);
    assert.equal(row.enabled, true, 'theo dõi của A không bị đổi');
  });
});

describe('Báo học bổng mới (luồng thông báo runScheduled trên DB thật)', () => {
  it('học bổng khớp được báo đúng một lần; chạy lần hai không trùng; học bổng được đánh dấu đã xét', async () => {
    const user = await registerUser('notify');
    const country = uniqueCountry('notify');
    const followed = await follow(user, { country });
    const alertId = followed.json.data.id;
    await pause(30);
    const matching = await createScholarship({ country });
    const other = await createScholarship({ country: uniqueCountry('other') });

    const first = await notificationPipelineService.runScheduled();
    assert.ok(first.checked >= 2);
    const rows = await newMatchRows(user.user.id, alertId);
    assert.deepEqual(rows.map((r) => r.scholarship_id), [matching.id]);
    const checked = await sql('SELECT id, alerts_checked_at FROM scholarships WHERE id = ANY($1)', [[matching.id, other.id]]);
    assert.ok(checked.every((s) => s.alerts_checked_at !== null));

    await notificationPipelineService.runScheduled();
    const again = await newMatchRows(user.user.id, alertId);
    assert.equal(again.length, 1, 'chạy lại không báo trùng');
  });

  it('học bổng admin thêm qua API cũng được báo', async () => {
    const user = await registerUser('adminAdd');
    const country = uniqueCountry('adminAdd');
    const followed = await follow(user, { country });
    await pause(30);
    const created = await admin.client.request('POST', '/api/scholarships', {
      body: { title: `Admin thêm ${Date.now()}`, provider: 'P', country, degree: 'Master' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    await notificationPipelineService.runScheduled();
    const rows = await newMatchRows(user.user.id, followed.json.data.id);
    assert.deepEqual(rows.map((r) => r.scholarship_id), [created.json.data.id]);
  });

  it('hai người cùng bộ lọc đều nhận; người không theo dõi không nhận', async () => {
    const country = uniqueCountry('shared');
    const u1 = await registerUser('shared1');
    const u2 = await registerUser('shared2');
    const bystander = await registerUser('bystander');
    await follow(u1, { country });
    await follow(u2, { country });
    await pause(30);
    const scholarship = await createScholarship({ country });
    await notificationPipelineService.runScheduled();
    const got = await sql('SELECT user_id FROM notifications WHERE scholarship_id = $1 AND type = $2', [scholarship.id, 'new_match']);
    assert.deepEqual(got.map((r) => r.user_id).sort(), [u1.user.id, u2.user.id].sort());
    assert.ok(!got.some((r) => r.user_id === bystander.user.id));
  });

  it('khớp nhiều theo dõi của cùng người: chỉ một thông báo, tính cho theo dõi tạo sớm nhất', async () => {
    const user = await registerUser('multi');
    const country = uniqueCountry('multi');
    const early = await follow(user, { country });
    const late = await follow(user, { country, degree: 'Master' });
    await pause(30);
    const scholarship = await createScholarship({ country, degree: 'Master' });
    await notificationPipelineService.runScheduled();
    const got = await sql('SELECT alert_id FROM notifications WHERE user_id = $1 AND scholarship_id = $2', [user.user.id, scholarship.id]);
    assert.deepEqual(got.map((r) => r.alert_id), [early.json.data.id]);
    assert.notEqual(early.json.data.id, late.json.data.id);
  });

  it(`tối đa ${ALERT_WEEKLY_LIMIT} thông báo mỗi theo dõi mỗi tuần; phần dư vẫn được đánh dấu đã xét`, async () => {
    const user = await registerUser('weekly');
    const country = uniqueCountry('weekly');
    const followed = await follow(user, { country });
    await pause(30);
    const created = [];
    for (let i = 0; i < ALERT_WEEKLY_LIMIT + 2; i += 1) created.push(await createScholarship({ country }));
    await notificationPipelineService.runScheduled();
    const rows = await newMatchRows(user.user.id, followed.json.data.id);
    assert.equal(rows.length, ALERT_WEEKLY_LIMIT);
    const unchecked = await sql('SELECT id FROM scholarships WHERE id = ANY($1) AND alerts_checked_at IS NULL', [created.map((s) => s.id)]);
    assert.equal(unchecked.length, 0);
  });

  it('tắt rồi bật: học bổng thêm lúc tắt không báo bù, học bổng thêm sau khi bật thì báo', async () => {
    const user = await registerUser('toggle');
    const country = uniqueCountry('toggle');
    const followed = await follow(user, { country });
    const { id } = followed.json.data;
    await user.client.request('PATCH', `/api/alerts/${id}`, { body: { enabled: false } });
    await pause(30);
    const whileOff = await createScholarship({ country });
    await pause(30);
    await user.client.request('PATCH', `/api/alerts/${id}`, { body: { enabled: true } });
    await pause(30);
    const afterOn = await createScholarship({ country });
    await sleepThenRun();
    const rows = await newMatchRows(user.user.id, id);
    assert.deepEqual(rows.map((r) => r.scholarship_id), [afterOn.id]);
    assert.ok(!rows.some((r) => r.scholarship_id === whileOff.id));
  });

  it('theo dõi đang tắt không nhận thông báo', async () => {
    const user = await registerUser('disabled');
    const country = uniqueCountry('disabled');
    const followed = await follow(user, { country });
    await user.client.request('PATCH', `/api/alerts/${followed.json.data.id}`, { body: { enabled: false } });
    await pause(30);
    await createScholarship({ country });
    await notificationPipelineService.runScheduled();
    const rows = await newMatchRows(user.user.id, followed.json.data.id);
    assert.equal(rows.length, 0);
  });

  it('học bổng đã tắt (is_active = false) không báo', async () => {
    const user = await registerUser('inactive');
    const country = uniqueCountry('inactive');
    const followed = await follow(user, { country });
    await pause(30);
    await createScholarship({ country, is_active: false });
    await notificationPipelineService.runScheduled();
    const rows = await newMatchRows(user.user.id, followed.json.data.id);
    assert.equal(rows.length, 0);
  });

  it('chuông hiện new_match kèm alert {id, filters}; xóa theo dõi thì thông báo còn, alert_id NULL, alert = null', async () => {
    const user = await registerUser('bell');
    const country = uniqueCountry('bell');
    const followed = await follow(user, { country });
    await pause(30);
    const scholarship = await createScholarship({ country });
    await notificationPipelineService.runScheduled();

    const bell = await user.client.request('GET', '/api/notifications');
    assert.equal(bell.status, 200, JSON.stringify(bell.json));
    const item = bell.json.data.find((n) => n.scholarship.id === scholarship.id);
    assert.equal(item.type, 'new_match');
    assert.deepEqual(item.alert, { id: followed.json.data.id, filters: { country } });
    assert.equal(item.days_left, null, 'học bổng không có hạn nộp vẫn hiện');

    const removed = await user.client.request('DELETE', `/api/alerts/${followed.json.data.id}`);
    assert.equal(removed.status, 200);
    const [row] = await sql('SELECT alert_id FROM notifications WHERE user_id = $1 AND scholarship_id = $2', [user.user.id, scholarship.id]);
    assert.equal(row.alert_id, null);

    const after = await user.client.request('GET', '/api/notifications');
    const kept = after.json.data.find((n) => n.scholarship.id === scholarship.id);
    assert.equal(kept.type, 'new_match');
    assert.equal(kept.alert, null);
  });

  it('chuông không hiện new_match khi học bổng quá hạn hoặc bị admin tắt', async () => {
    const user = await registerUser('bellHidden');
    const country = uniqueCountry('bellHidden');
    await follow(user, { country });
    await pause(30);
    const toExpire = await createScholarship({ country });
    const toDisable = await createScholarship({ country });
    await notificationPipelineService.runScheduled();
    await sql(`UPDATE scholarships SET deadline = now() - interval '3 days' WHERE id = $1`, [toExpire.id]);
    await sql('UPDATE scholarships SET is_active = false WHERE id = $1', [toDisable.id]);
    const bell = await user.client.request('GET', '/api/notifications');
    const ids = bell.json.data.map((n) => n.scholarship.id);
    assert.ok(!ids.includes(toExpire.id));
    assert.ok(!ids.includes(toDisable.id));
  });

  it('không có theo dõi nào vẫn đánh dấu học bổng mới là đã xét', async () => {
    const orphanCountry = uniqueCountry('nobody');
    const scholarship = await createScholarship({ country: orphanCountry });
    await notificationPipelineService.runScheduled();
    const [row] = await sql('SELECT alerts_checked_at FROM scholarships WHERE id = $1', [scholarship.id]);
    assert.notEqual(row.alerts_checked_at, null);
  });

  it('gọi chồng chỉ chạy một lượt và nhận cùng kết quả', async () => {
    await createScholarship({ country: uniqueCountry('overlap') });
    const [first, second] = await Promise.all([
      notificationPipelineService.runScheduled(),
      notificationPipelineService.runScheduled(),
    ]);
    assert.deepEqual(first, second);
  });
});
