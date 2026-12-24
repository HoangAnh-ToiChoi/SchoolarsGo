import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, mockServiceFunctions, srcUrl } from './helpers/mockService.js';
import { DEMO_PROFILE_REASON, DEMO_SKIP, DEMO_SOURCE } from '~/constants/job.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';

// Giả lập model, nhắc hạn và gửi mail TRƯỚC khi nạp service (không DB, không Brevo)
const demoRef = mockService(srcUrl('models/demo.model.js'));
const notificationRef = mockService(srcUrl('models/notification.model.js'));
const alertRef = mockService(srcUrl('models/alert.model.js'));
const alertMatchRef = mockService(srcUrl('models/alertMatch.model.js'));
const reminderRef = mockService(srcUrl('services/notification.service.js'));
const mailRef = mockServiceFunctions(srcUrl('configs/email.js'), ['isMailConfigured', 'sendMail']);
const { default: demoJobService } = await import('~/services/demoJob.service.js');

const NOW = new Date('2026-12-24T03:00:00Z'); // 10:00 giờ VN ngày 24/12
const makeScholarship = (id, deadline = '2026-12-30T00:00:00') => ({ id, slug: id, title: `Học bổng ${id}`, provider: 'P', deadline });

// alerts: bộ lọc người bấm theo dõi; matches(filters, id) quyết định học bổng nào khớp bộ lọc nào
const setupWorld = ({ open = [], matched = [], mailOn = true, alerts = [], matches = () => false } = {}) => {
  const world = { saved: [], inserted: [], reminders: [], mails: [] };
  demoRef.current = {
    findOpenScholarships: async () => open,
    findMatchedScholarshipIds: async () => new Set(matched),
    saveScholarship: async (userId, scholarshipId) => world.saved.push({ userId, scholarshipId }),
    findRecipient: async () => ({ email: 'admin@test.vn', full_name: 'Admin' }),
  };
  notificationRef.current = { insertIgnoreDuplicates: async (rows) => world.inserted.push(...rows) };
  alertRef.current = { findAllByUser: async () => alerts };
  alertMatchRef.current = { findMatchingIds: async (filters, ids) => ids.filter((id) => matches(filters, id)) };
  reminderRef.current = { generateDeadlineReminders: async (options) => world.reminders.push(options) };
  mailRef.current = {
    isMailConfigured: () => mailOn,
    sendMail: async (mail) => { world.mails.push(mail); return true; },
  };
  return world;
};

// Mail gửi nền: chờ một nhịp cho tác vụ nền chạy xong rồi mới kiểm
const flush = () => new Promise((resolve) => setImmediate(resolve));

test('nhắc hạn: lưu 1 học bổng sắp hạn cho đúng người bấm, tạo nhắc bằng luật thật, xếp gửi mail', async () => {
  const world = setupWorld({ open: [makeScholarship('a')] });

  const result = await demoJobService.remindDeadline('u1', { now: NOW });
  await flush();

  assert.deepEqual(world.saved, [{ userId: 'u1', scholarshipId: 'a' }]);
  assert.deepEqual(world.reminders, [{ userId: 'u1', now: NOW }]);
  assert.equal(result.daysLeft, 6);
  assert.equal(result.mailQueued, true);
  assert.equal(world.mails.length, 1);
  assert.equal(world.mails[0].to, 'admin@test.vn');
  assert.match(world.mails[0].subject, /^Sắp hết hạn: Học bổng a$/);
});

test('học bổng mới: 1 mức 1 + 1 mức 2, bỏ học bổng đã báo, mức 2 ghi rõ là chọn ngẫu nhiên', async () => {
  const world = setupWorld({ open: ['a', 'b', 'c'].map((id) => makeScholarship(id)), matched: ['a'] });

  const result = await demoJobService.alertNewScholarships('u1', { now: NOW });
  await flush();

  assert.equal(result.filter, 1);
  assert.equal(result.profile, 1);
  assert.deepEqual(world.inserted.map((row) => row.match_level).sort(), [MATCH_LEVEL.FILTER, MATCH_LEVEL.PROFILE]);
  assert.ok(world.inserted.every((row) => row.user_id === 'u1' && row.scholarship_id !== 'a'));
  assert.deepEqual(world.inserted.find((row) => row.match_level === MATCH_LEVEL.PROFILE).match_reasons, [DEMO_PROFILE_REASON]);
  assert.equal(world.mails.length, 1);
});

test('đầu vào không dùng được: chưa cấu hình mail thì vẫn tạo thông báo nhưng không gửi', async () => {
  const world = setupWorld({ open: [makeScholarship('a')], mailOn: false });

  const result = await demoJobService.remindDeadline('u1', { now: NOW });
  await flush();

  assert.equal(world.saved.length, 1);
  assert.deepEqual({ mailQueued: result.mailQueued, skipped: result.skipped }, { mailQueued: false, skipped: DEMO_SKIP.MAIL_OFF });
  assert.equal(world.mails.length, 0);
});

test('không tìm thấy: không có học bổng sắp hạn → no_due, không ghi gì', async () => {
  const world = setupWorld({ open: [] });

  const result = await demoJobService.remindDeadline('u1', { now: NOW });

  assert.equal(result.skipped, DEMO_SKIP.NO_DUE);
  assert.equal(world.saved.length + world.reminders.length, 0);
});

test('không tìm thấy: đã báo hết học bổng đang mở → no_new, không ghi gì', async () => {
  const world = setupWorld({ open: [makeScholarship('a')], matched: ['a'] });

  const result = await demoJobService.alertNewScholarships('u1', { now: NOW });

  assert.equal(result.skipped, DEMO_SKIP.NO_NEW);
  assert.equal(world.inserted.length, 0);
});

test('Brevo lỗi khi gửi nền: vẫn trả kết quả, không làm hỏng thông báo đã tạo', async (t) => {
  const world = setupWorld({ open: [makeScholarship('a')] });
  mailRef.current.sendMail = async () => { throw Object.assign(new Error('timeout'), { code: 23 }); };
  t.mock.method(console, 'warn', () => {});

  const result = await demoJobService.remindDeadline('u1', { now: NOW });
  await flush();

  assert.equal(result.mailQueued, true);
  assert.equal(world.saved.length, 1);
});

test('học bổng mới: có bộ lọc theo dõi thì mức 1 lấy đúng học bổng khớp, ghi alert_id để chuông hiện nhãn bộ lọc', async () => {
  const japan = { id: 'al1', enabled: true, filters: { country: 'Nhật Bản' } };
  const korea = { id: 'al2', enabled: true, filters: { country: 'Hàn Quốc' } };
  const off = { id: 'al3', enabled: false, filters: { country: 'Mỹ' } };
  const country = { a: 'Nhật Bản', b: 'Hàn Quốc', c: 'Mỹ', d: 'Úc' };
  const world = setupWorld({
    open: ['a', 'b', 'c', 'd'].map((id) => makeScholarship(id)),
    alerts: [japan, korea, off],
    matches: (filters, id) => country[id] === filters.country,
  });

  const result = await demoJobService.alertNewScholarships('u1', { now: NOW });
  await flush();

  const filterRows = world.inserted.filter((row) => row.match_level === MATCH_LEVEL.FILTER);
  assert.equal(result.source, DEMO_SOURCE.FILTER);
  assert.equal(result.alerts, 2);
  assert.deepEqual(filterRows.map((row) => [row.alert_id, row.scholarship_id]).sort(), [['al1', 'a'], ['al2', 'b']]);
  assert.ok(!world.inserted.some((row) => row.scholarship_id === 'c' && row.match_level === MATCH_LEVEL.FILTER));
  assert.match(world.mails[0].html, /Khớp bộ lọc bạn theo dõi: Nhật Bản/);
});

test('học bổng mới: có bộ lọc nhưng không còn học bổng khớp → chọn ngẫu nhiên và ghi rõ lý do', async () => {
  const world = setupWorld({ open: [makeScholarship('a'), makeScholarship('b')], alerts: [{ id: 'al1', enabled: true, filters: { country: 'Pháp' } }] });

  const result = await demoJobService.alertNewScholarships('u1', { now: NOW });
  await flush();

  assert.equal(result.source, DEMO_SOURCE.NO_MATCH);
  assert.equal(result.filter, 1);
  assert.equal(world.inserted.find((row) => row.match_level === MATCH_LEVEL.FILTER).alert_id, null);
  assert.match(world.mails[0].html, /không còn học bổng mới khớp bộ lọc/);
});

test('học bổng mới: chưa theo dõi bộ lọc nào → chọn ngẫu nhiên, nguồn no_alert', async () => {
  const world = setupWorld({ open: [makeScholarship('a')] });

  const result = await demoJobService.alertNewScholarships('u1', { now: NOW });
  await flush();

  assert.equal(result.source, DEMO_SOURCE.NO_ALERT);
  assert.match(world.mails[0].html, /chưa theo dõi bộ lọc nào/);
});
