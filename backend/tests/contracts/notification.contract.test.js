import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { NEW_MATCH_LIMIT } from '~/constants/notification.js';
import { vnToday, addDays, toVnDate, daysBetween, milestoneFor } from '~/utils/deadline.js';

const modelRef = mockService(srcUrl('models/notification.model.js'));
const { default: notificationService } = await import('~/services/notification.service.js');


// Repository giả: ghi lại các bản ghi được thêm để kiểm tra
const fakeRepo = ({ saved = [], drafts = [], rows = [] } = {}) => {
  const inserted = [];
  const asked = [];
  return {
    inserted,
    asked,
    findSavedDueBetween: async () => saved,
    findDraftApplicationsDueBetween: async () => drafts,
    insertIgnoreDuplicates: async (items) => inserted.push(...items),
    // Giống model thật: lọc theo loại, bỏ thông báo cũ hơn `since`, mới nhất trước, cắt theo limit
    findByUserAndType: async (userId, type, { limit, since = null }) => {
      asked.push({ userId, type, limit, since });
      const sinceMs = since ? Date.parse(since) : null;
      return rows
        .filter((r) => r.type === type)
        .filter((r) => sinceMs === null || Date.parse(r.created_at) >= sinceMs)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        .slice(0, limit);
    },
    markRead: async (_userId, id) => id === 'n-1',
    markAllRead: async () => 2,
  };
};

const NOW = new Date('2026-11-10T03:00:00Z'); // 10:00 ngày 10/11 giờ Việt Nam

test('milestoneFor picks the nearest reminder at or after the days left', () => {
  assert.equal(milestoneFor(0), 1);
  assert.equal(milestoneFor(1), 1);
  assert.equal(milestoneFor(5), 7);
  assert.equal(milestoneFor(14), 14);
  assert.equal(milestoneFor(15), null);
  assert.equal(milestoneFor(-1), null);
});

test('vnToday uses Vietnam time, not UTC', () => {
  // 18:00 UTC ngày 10/11 = 01:00 ngày 11/11 ở Việt Nam
  assert.equal(vnToday(new Date('2026-11-10T18:00:00Z')), '2026-11-11');
  assert.equal(daysBetween('2026-11-10', '2026-11-15T00:00:00'), 5);
});

test('generateDeadlineReminders prefers the draft application over the saved entry', async () => {
  const repo = fakeRepo({
    saved: [
      { user_id: 'u1', scholarship_id: 's1', application_id: null, deadline: '2026-11-15T00:00:00' },
      { user_id: 'u1', scholarship_id: 's2', application_id: null, deadline: '2026-11-19T00:00:00' },
    ],
    drafts: [{ user_id: 'u1', scholarship_id: 's1', application_id: 'a1', deadline: '2026-11-15T00:00:00' }],
  });
  modelRef.current = repo;
  await notificationService.generateDeadlineReminders({ now: NOW });

  assert.deepEqual(
    repo.inserted.map((r) => [r.scholarship_id, r.application_id, r.milestone]).sort(),
    [['s1', 'a1', 7], ['s2', null, 14]]
  );
  assert.ok(repo.inserted.every((r) => r.type === 'deadline'));
});

test('getAll keeps one notification per scholarship, drops expired deadlines and submitted applications', async () => {
  // Tính theo ngày giờ VN như service: dùng giờ UTC thì 0h–7h sáng VN ra 4 ngày và test fail
  const future = `${addDays(vnToday(), 5)}T00:00:00`;
  const scholarship = { id: 's1', slug: 'a', title: 'A', provider: 'P', deadline: future };
  const repo = fakeRepo({
    rows: [
      { id: 'n-2', type: 'deadline', milestone: 7, read_at: null, created_at: '2', scholarships: scholarship },
      { id: 'n-1', type: 'deadline', milestone: 14, read_at: '2026-11-01', created_at: '1', scholarships: scholarship },
      { id: 'n-3', type: 'deadline', milestone: 1, read_at: null, created_at: '0', scholarships: { ...scholarship, id: 's9', deadline: '2020-01-01T00:00:00' } },
      { id: 'n-4', type: 'deadline', milestone: 7, read_at: null, created_at: '0', applications: { status: 'submitted' }, scholarships: { ...scholarship, id: 's8' } },
    ],
  });
  modelRef.current = repo;
  const { data, unread } = await notificationService.getAll('u1');

  assert.deepEqual(data.map((n) => n.id), ['n-2']);
  assert.equal(data[0].days_left, 5);
  assert.equal(data[0].scholarship.slug, 'a');
  assert.equal(unread, 1);
});

test('markRead returns 404 for a notification the user does not own', async () => {
  modelRef.current = fakeRepo();
  await assert.doesNotReject(notificationService.markRead('u1', 'n-1'));
  await assert.rejects(notificationService.markRead('u1', 'other'), (err) => err.statusCode === 404);
});

test('getAll chỉ tạo nhắc hạn một lần mỗi ngày cho mỗi người (mở chuông nhiều lần không ghi DB lại)', async () => {
  let generated = 0;
  modelRef.current = { ...fakeRepo(), findSavedDueBetween: async () => { generated += 1; return []; } };
  await notificationService.getAll('once-per-day-user');
  await notificationService.getAll('once-per-day-user');
  await notificationService.getAll('another-user');
  assert.equal(generated, 2);
});

test('getAll bỏ nhắc hạn của học bổng admin đã tắt', async () => {
  const future = '2099-01-01T00:00:00';
  modelRef.current = fakeRepo({
    rows: [
      { id: 'n1', type: 'deadline', scholarships: { id: 's1', deadline: future, is_active: false } },
      { id: 'n2', type: 'deadline', scholarships: { id: 's2', deadline: future, is_active: true } },
    ],
  });
  const { data } = await notificationService.getAll('inactive-filter-user');
  assert.deepEqual(data.map((n) => n.id), ['n2']);
});

test('refreshUserReminders: lỗi DB chỉ ghi log, không ném', async () => {
  modelRef.current = { ...fakeRepo(), findSavedDueBetween: async () => { throw new Error('db down'); } };
  const warn = console.warn;
  console.warn = () => {};
  try {
    await assert.doesNotReject(notificationService.refreshUserReminders('u1'));
  } finally {
    console.warn = warn;
  }
});

test('getChannel trả kênh realtime ngẫu nhiên của chính người dùng', async () => {
  const asked = [];
  modelRef.current = { ...fakeRepo(), findRealtimeTopic: async (userId) => { asked.push(userId); return 'a1b2'; } };
  assert.deepEqual(await notificationService.getChannel('u1'), { topic: 'user:a1b2' });
  assert.deepEqual(asked, ['u1']);
});

test('getChannel: chưa có kênh (DB chưa chạy migration 010) → 404, chuông vẫn dùng cách tự làm mới', async () => {
  modelRef.current = { ...fakeRepo(), findRealtimeTopic: async () => null };
  await assert.rejects(notificationService.getChannel('u1'), { code: 'NOTIFICATION_CHANNEL_NOT_FOUND', statusCode: 404 });
});

test('R25: hạn có múi giờ (ISO Z / +07:00 / Date) đổi sang ngày giờ VN; hạn không múi giờ giữ nguyên ngày', () => {
  assert.equal(toVnDate('2026-12-01T17:00:00Z'), '2026-12-02');
  assert.equal(toVnDate('2026-12-01T16:59:59.000Z'), '2026-12-01');
  assert.equal(toVnDate('2026-12-02T00:00:00+07:00'), '2026-12-02');
  assert.equal(toVnDate(new Date('2026-12-01T17:00:00Z')), '2026-12-02');
  assert.equal(toVnDate('2026-12-02T00:00:00'), '2026-12-02');
  assert.equal(daysBetween('2026-11-24', '2026-12-01T17:00:00Z'), 8);
});

// ---------- new_match (học bổng mới khớp theo dõi) ----------

const NEW_MATCH_SCHOLARSHIP = { id: 'm1', slug: 'm', title: 'M', provider: 'P', deadline: null, is_active: true };
const newMatchRow = (id, createdAt, overrides = {}) => ({
  id, type: 'new_match', milestone: 0, read_at: null, created_at: createdAt, application_id: null,
  scholarships: { ...NEW_MATCH_SCHOLARSHIP, id: `s-${id}` }, ...overrides,
});
const ALERT_REF = { id: 'alert-1', filters: { country: 'Japan' } };

test('getAll: new_match không có hạn nộp vẫn hiện, days_left = null, kèm alert {id, filters}', async () => {
  modelRef.current = fakeRepo({ rows: [newMatchRow('nm1', '2026-11-09T00:00:00Z', { scholarship_alerts: ALERT_REF })] });
  const { data, unread } = await notificationService.getAll('nm-user-1', { now: NOW });
  assert.equal(data.length, 1);
  assert.equal(data[0].type, 'new_match');
  assert.equal(data[0].days_left, null);
  assert.deepEqual(data[0].alert, ALERT_REF);
  assert.equal(unread, 1);
});

test('getAll: alert = null khi theo dõi đã bị xóa (alert_id NULL) hoặc là thông báo nhắc hạn', async () => {
  const future = `${addDays(vnToday(NOW), 5)}T00:00:00`;
  modelRef.current = fakeRepo({
    rows: [
      newMatchRow('nm1', '2026-11-09T00:00:00Z', { scholarship_alerts: null }),
      { id: 'd1', type: 'deadline', milestone: 7, created_at: '2026-11-08T00:00:00Z', scholarships: { ...NEW_MATCH_SCHOLARSHIP, id: 'sd', deadline: future } },
    ],
  });
  const { data } = await notificationService.getAll('nm-user-2', { now: NOW });
  assert.deepEqual(data.map((n) => [n.id, n.alert]), [['nm1', null], ['d1', null]]);
});

test('getAll: new_match ẩn khi học bổng quá hạn hoặc admin đã tắt (is_active = false)', async () => {
  const expired = { ...NEW_MATCH_SCHOLARSHIP, id: 'sx', deadline: '2020-01-01T00:00:00' };
  modelRef.current = fakeRepo({
    rows: [
      newMatchRow('expired', '2026-11-09T03:00:00Z', { scholarships: expired }),
      newMatchRow('inactive', '2026-11-09T02:00:00Z', { scholarships: { ...NEW_MATCH_SCHOLARSHIP, id: 'si', is_active: false } }),
      newMatchRow('ok', '2026-11-09T01:00:00Z'),
    ],
  });
  const { data } = await notificationService.getAll('nm-user-3', { now: NOW });
  assert.deepEqual(data.map((n) => n.id), ['ok']);
});

test('getAll: new_match còn hạn nộp hiện days_left đúng theo ngày giờ VN', async () => {
  const deadline = `${addDays(vnToday(NOW), 12)}T00:00:00`;
  modelRef.current = fakeRepo({
    rows: [newMatchRow('nm1', '2026-11-09T00:00:00Z', { scholarships: { ...NEW_MATCH_SCHOLARSHIP, deadline } })],
  });
  const { data } = await notificationService.getAll('nm-user-4', { now: NOW });
  assert.equal(data[0].days_left, 12);
});

test('getAll: new_match không bị loại vì "đơn đã nộp" như nhắc hạn', async () => {
  modelRef.current = fakeRepo({ rows: [newMatchRow('nm1', '2026-11-09T00:00:00Z', { applications: { status: 'submitted' } })] });
  const { data } = await notificationService.getAll('nm-user-5', { now: NOW });
  assert.deepEqual(data.map((n) => n.id), ['nm1']);
});

test('getAll: nhắc hạn và new_match được lấy riêng rồi trộn theo thời gian mới nhất trước', async () => {
  const future = `${addDays(vnToday(NOW), 5)}T00:00:00`;
  const deadlineRow = (id, createdAt, sid) => ({
    id, type: 'deadline', milestone: 7, read_at: null, created_at: createdAt,
    scholarships: { id: sid, slug: sid, title: sid, provider: 'P', deadline: future },
  });
  const repo = fakeRepo({
    rows: [
      deadlineRow('d-old', '2026-11-05T00:00:00Z', 'sd1'),
      newMatchRow('n-mid', '2026-11-07T00:00:00Z'),
      deadlineRow('d-new', '2026-11-09T00:00:00Z', 'sd2'),
      newMatchRow('n-newest', '2026-11-09T12:00:00Z'),
    ],
  });
  modelRef.current = repo;
  const { data } = await notificationService.getAll('nm-user-6', { now: NOW });
  assert.deepEqual(data.map((n) => n.id), ['n-newest', 'd-new', 'n-mid', 'd-old']);
  assert.deepEqual(repo.asked.map((a) => a.type).sort(), ['deadline', 'new_match']);
});

test('getAll: new_match lấy tối đa 50 và chỉ trong 30 ngày; nhắc hạn dùng limit của người gọi, không có since', async () => {
  const repo = fakeRepo();
  modelRef.current = repo;
  await notificationService.getAll('nm-user-7', { limit: 5, now: NOW });
  const deadline = repo.asked.find((a) => a.type === 'deadline');
  const newMatch = repo.asked.find((a) => a.type === 'new_match');
  assert.deepEqual([deadline.limit, deadline.since], [5, null]);
  assert.equal(newMatch.limit, NEW_MATCH_LIMIT);
  assert.equal(newMatch.since, new Date(NOW.getTime() - 30 * 864e5).toISOString());
});

test('getAll: new_match cũ hơn 30 ngày không hiện, đúng 30 ngày thì còn', async () => {
  modelRef.current = fakeRepo({
    rows: [
      newMatchRow('thirty-days', new Date(NOW.getTime() - 30 * 864e5).toISOString()),
      newMatchRow('thirty-one', new Date(NOW.getTime() - 31 * 864e5).toISOString()),
    ],
  });
  const { data } = await notificationService.getAll('nm-user-8', { now: NOW });
  assert.deepEqual(data.map((n) => n.id), ['thirty-days']);
});

test('getAll: học bổng mới về nhiều không đẩy nhắc hạn ra khỏi chuông (mỗi loại một truy vấn)', async () => {
  const future = `${addDays(vnToday(NOW), 5)}T00:00:00`;
  const manyNewMatches = Array.from({ length: 80 }, (_, i) => newMatchRow(`n${i}`, new Date(NOW.getTime() - (i + 1) * 60000).toISOString()));
  const oldReminder = {
    id: 'reminder', type: 'deadline', milestone: 7, read_at: null, created_at: '2026-10-20T00:00:00Z',
    scholarships: { id: 'sr', slug: 'sr', title: 'R', provider: 'P', deadline: future },
  };
  modelRef.current = fakeRepo({ rows: [...manyNewMatches, oldReminder] });
  const { data } = await notificationService.getAll('nm-user-9', { now: NOW });
  assert.ok(data.some((n) => n.id === 'reminder'), 'nhắc hạn cũ vẫn còn');
  assert.equal(data.filter((n) => n.type === 'new_match').length, NEW_MATCH_LIMIT);
});

test('getAll: cùng một học bổng có cả nhắc hạn lẫn new_match thì hiện cả hai (dedupe theo loại)', async () => {
  const future = `${addDays(vnToday(NOW), 5)}T00:00:00`;
  const scholarship = { id: 'same', slug: 's', title: 'S', provider: 'P', deadline: future, is_active: true };
  modelRef.current = fakeRepo({
    rows: [
      { id: 'd', type: 'deadline', milestone: 7, created_at: '2026-11-09T00:00:00Z', scholarships: scholarship },
      newMatchRow('n', '2026-11-08T00:00:00Z', { scholarships: scholarship }),
    ],
  });
  const { data } = await notificationService.getAll('nm-user-10', { now: NOW });
  assert.deepEqual(data.map((n) => n.id).sort(), ['d', 'n']);
});
