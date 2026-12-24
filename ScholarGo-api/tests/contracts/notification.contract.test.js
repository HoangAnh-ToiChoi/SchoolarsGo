import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { createReminderWorld } from './helpers/reminderWorld.js';
import { NEW_MATCH_LIMIT } from '~/constants/notification.js';
import { vnToday, addDays, toVnDate, daysBetween, milestoneFor } from '~/utils/deadline.js';

const modelRef = mockService(srcUrl('models/notification/notification.model.js'));
// Kênh mặc định (nhắc hạn bật); mail giả ghi lại những gì được xếp và đánh dấu đã gửi như bản thật
const preferenceRef = mockService(srcUrl('services/notification/preference.service.js'));
const mailRef = mockService(srcUrl('services/notification/mail.service.js'));
preferenceRef.current = {
  dropMuted: async (rows) => rows,
  channelsFor: async (userIds) => new Map(userIds.map((id) => [id, { deadline: 'instant', filter: 'instant', profile: 'off', interest: 'instant' }])),
};
mailRef.current = { queue: async () => 0 };
const { default: notificationService } = await import('~/services/notification/notification.service.js');
const { default: deadlineReminderService } = await import('~/services/notification/deadlineReminder.service.js');

// Model giả chạy trên thế giới trong bộ nhớ; `rows` là thông báo có sẵn, `seedDeadline` thêm cả lý do nhắc (đã lưu)
const fakeRepo = ({ rows = [] } = {}) => {
  const { world, model } = createReminderWorld();
  world.notifications.push(...rows);
  const asked = [];
  const findByUserAndType = model.findByUserAndType;
  const findDeadlineByUser = model.findDeadlineByUser;
  // Dòng new_match dựng sẵn không ghi người nhận: coi là của người đang mở chuông
  const own = (userId) => world.notifications.forEach((n) => { n.user_id ??= userId; });
  return {
    ...model,
    world,
    asked,
    findByUserAndType: async (userId, type, options) => {
      own(userId);
      asked.push({ userId, type, limit: options.limit, since: options.since ?? null });
      return findByUserAndType(userId, type, options);
    },
    findDeadlineByUser: async (userId, options) => {
      own(userId);
      asked.push({ userId, type: 'deadline', limit: options.limit, since: null });
      return findDeadlineByUser(userId, options);
    },
  };
};

// Nhắc hạn có sẵn kèm lý do hiện tại (người dùng đang lưu học bổng, đúng ngày hạn hiện tại)
const seedDeadline = (repo, userId, { id, scholarship, milestone = 7, created_at: createdAt, read_at: readAt = null }) => {
  repo.world.scholarships.set(scholarship.id, { is_active: true, ...scholarship });
  repo.world.saved.push({ user_id: userId, scholarship_id: scholarship.id });
  repo.world.notifications.push({
    id, user_id: userId, type: 'deadline', scholarship_id: scholarship.id, application_id: null, milestone,
    deadline_day: toVnDate(scholarship.deadline), read_at: readAt, created_at: createdAt,
  });
};

const NOW = new Date('2026-11-10T03:00:00Z'); // 10:00 ngày 10/11 giờ Việt Nam

test('milestoneFor picks the nearest reminder at or after the days left', () => {
  assert.equal(milestoneFor(0), 1);
  assert.equal(milestoneFor(1), 1);
  assert.equal(milestoneFor(5), 7);
  assert.equal(milestoneFor(7), 7);
  assert.equal(milestoneFor(8), null);
  assert.equal(milestoneFor(-1), null);
});

test('vnToday uses Vietnam time, not UTC', () => {
  // 18:00 UTC ngày 10/11 = 01:00 ngày 11/11 ở Việt Nam
  assert.equal(vnToday(new Date('2026-11-10T18:00:00Z')), '2026-11-11');
  assert.equal(daysBetween('2026-11-10', '2026-11-15T00:00:00'), 5);
});

test('job nhắc hạn: nháp thắng mục đã lưu, ghi kèm ngày hạn', async () => {
  const repo = fakeRepo();
  repo.world.scholarships.set('s1', { id: 's1', deadline: '2026-11-15T00:00:00', is_active: true });
  repo.world.scholarships.set('s2', { id: 's2', deadline: '2026-11-11T00:00:00', is_active: true });
  repo.world.scholarships.set('s3', { id: 's3', deadline: '2026-11-18T00:00:00', is_active: true });
  repo.world.saved.push({ user_id: 'u1', scholarship_id: 's1' }, { user_id: 'u1', scholarship_id: 's2' }, { user_id: 'u1', scholarship_id: 's3' });
  repo.world.applications.push({ id: 'a1', user_id: 'u1', scholarship_id: 's1', status: 'draft' });
  modelRef.current = repo;
  await deadlineReminderService.run({ now: NOW });

  const inserted = repo.world.notifications.map((r) => [r.scholarship_id, r.application_id, r.milestone, r.deadline_day]);
  assert.deepEqual(inserted.sort(), [['s1', 'a1', 7, '2026-11-15'], ['s2', null, 1, '2026-11-11']], 'còn 8 ngày (s3) thì chưa nhắc');
  assert.ok(repo.world.notifications.every((r) => r.type === 'deadline'));
});

test('getAll giữ mốc mới nhất mỗi học bổng, kèm days_left và slug', async () => {
  const future = `${addDays(vnToday(NOW), 1)}T00:00:00`;
  const scholarship = { id: 's1', slug: 'a', title: 'A', provider: 'P', deadline: future };
  const repo = fakeRepo();
  seedDeadline(repo, 'u1', { id: 'n-1', scholarship, milestone: 7, created_at: '2026-11-01T00:00:00Z', read_at: '2026-11-02T00:00:00Z' });
  repo.world.notifications.push({ ...repo.world.notifications[0], id: 'n-2', milestone: 1, read_at: null, created_at: '2026-11-08T00:00:00Z' });
  modelRef.current = repo;
  const { data, unread } = await notificationService.getAll('u1', { now: NOW });

  assert.deepEqual(data.map((n) => n.id), ['n-2']);
  assert.equal(data[0].days_left, 1);
  assert.equal(data[0].scholarship.slug, 'a');
  assert.equal(unread, 1);
});

test('markRead returns 404 for a notification the user does not own', async () => {
  modelRef.current = fakeRepo({ rows: [{ id: 'n-1', user_id: 'u1', type: 'deadline' }, { id: 'n-2', user_id: 'u2', type: 'deadline' }] });
  await assert.doesNotReject(notificationService.markRead('u1', 'n-1'));
  await assert.rejects(notificationService.markRead('u1', 'n-2'), (err) => err.statusCode === 404);
  await assert.rejects(notificationService.markRead('u1', 'other'), (err) => err.statusCode === 404);
});

test('getAll bỏ nhắc hạn của học bổng admin đã tắt', async () => {
  const future = `${addDays(vnToday(NOW), 3)}T00:00:00`;
  const repo = fakeRepo();
  seedDeadline(repo, 'u1', { id: 'n1', scholarship: { id: 's1', deadline: future, is_active: false }, milestone: 7, created_at: '2026-11-09T00:00:00Z' });
  seedDeadline(repo, 'u1', { id: 'n2', scholarship: { id: 's2', deadline: future }, milestone: 7, created_at: '2026-11-09T00:00:00Z' });
  modelRef.current = repo;
  const { data } = await notificationService.getAll('u1', { now: NOW });
  assert.deepEqual(data.map((n) => n.id), ['n2']);
});

test('refreshForUser: lỗi DB chỉ ghi log, không ném', async () => {
  modelRef.current = { ...fakeRepo(), findSavedDueBetween: async () => { throw new Error('db down'); } };
  const warn = console.warn;
  console.warn = () => {};
  try {
    await assert.doesNotReject(deadlineReminderService.refreshForUser('u1'));
  } finally {
    console.warn = warn;
  }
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
  const repo = fakeRepo({ rows: [newMatchRow('nm1', '2026-11-09T00:00:00Z', { scholarship_alerts: null })] });
  const scholarship = { ...NEW_MATCH_SCHOLARSHIP, id: 'sd', deadline: future };
  seedDeadline(repo, 'nm-user-2', { id: 'd1', scholarship, created_at: '2026-11-08T00:00:00Z' });
  modelRef.current = repo;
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
  const scholarshipOf = (sid) => ({ id: sid, slug: sid, title: sid, provider: 'P', deadline: future });
  const repo = fakeRepo({
    rows: [newMatchRow('n-mid', '2026-11-07T00:00:00Z'), newMatchRow('n-newest', '2026-11-09T12:00:00Z')],
  });
  seedDeadline(repo, 'nm-user-6', { id: 'd-old', scholarship: scholarshipOf('sd1'), created_at: '2026-11-05T00:00:00Z' });
  seedDeadline(repo, 'nm-user-6', { id: 'd-new', scholarship: scholarshipOf('sd2'), created_at: '2026-11-09T00:00:00Z' });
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
  const repo = fakeRepo({ rows: manyNewMatches });
  const scholarship = { id: 'sr', slug: 'sr', title: 'R', provider: 'P', deadline: future };
  seedDeadline(repo, 'nm-user-9', { id: 'reminder', scholarship, created_at: '2026-10-20T00:00:00Z' });
  modelRef.current = repo;
  const { data } = await notificationService.getAll('nm-user-9', { now: NOW });
  assert.ok(data.some((n) => n.id === 'reminder'), 'nhắc hạn cũ vẫn còn');
  assert.equal(data.filter((n) => n.type === 'new_match').length, NEW_MATCH_LIMIT);
});

test('getAll: cùng một học bổng có cả nhắc hạn lẫn new_match thì hiện cả hai (dedupe theo loại)', async () => {
  const future = `${addDays(vnToday(NOW), 5)}T00:00:00`;
  const scholarship = { id: 'same', slug: 's', title: 'S', provider: 'P', deadline: future, is_active: true };
  const repo = fakeRepo({ rows: [newMatchRow('n', '2026-11-08T00:00:00Z', { scholarships: scholarship })] });
  seedDeadline(repo, 'nm-user-10', { id: 'd', scholarship, created_at: '2026-11-09T00:00:00Z' });
  modelRef.current = repo;
  const { data } = await notificationService.getAll('nm-user-10', { now: NOW });
  assert.deepEqual(data.map((n) => n.id).sort(), ['d', 'n']);
});
