// Nhắc hạn theo CHUỖI thao tác, kiểm ở chuông: lưu → nháp → nộp, bỏ lưu, xóa nháp, dời hạn, gia hạn đợt mới.
import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { createReminderWorld } from './helpers/reminderWorld.js';
import { NOTIFICATION_INSERT_CHUNK } from '~/constants/notification.js';
import { addDays, vnToday } from '~/utils/deadline.js';

const modelRef = mockService(srcUrl('models/notification.model.js'));
// Kênh thông báo mặc định (nhắc hạn bật) và không gửi mail: test riêng ở notificationPreference / notificationDelivery
const preferenceRef = mockService(srcUrl('services/notificationPreference.service.js'));
const deliveryRef = mockService(srcUrl('services/notificationDelivery.service.js'));
preferenceRef.current = {
  dropMuted: async (rows) => rows,
  channelsFor: async (userIds) => new Map(userIds.map((id) => [id, { deadline: 'instant', filter: 'digest', profile: 'off', interest: 'digest' }])),
};
deliveryRef.current = { dispatch: async () => ({ instant: 0 }) };
const { default: notificationService } = await import('~/services/notification.service.js');

const NOW = new Date('2026-11-10T03:00:00Z'); // 10:00 ngày 10/11 giờ VN
const TODAY = vnToday(NOW);
const dayAt = (offset) => `${addDays(TODAY, offset)}T00:00:00`;
const daysLater = (days) => new Date(NOW.getTime() + days * 864e5);

function setup({ deadlineIn = 10 } = {}) {
  const { world, model } = createReminderWorld();
  modelRef.current = model;
  world.scholarships.set('s1', { id: 's1', slug: 's1', title: 'S1', provider: 'P', deadline: dayAt(deadlineIn), is_active: true });
  const user = 'u1';
  const actions = {
    save: () => world.saved.push({ user_id: user, scholarship_id: 's1' }),
    unsave: () => { world.saved = world.saved.filter((item) => item.scholarship_id !== 's1'); },
    createDraft: () => world.applications.push({ id: 'a1', user_id: user, scholarship_id: 's1', status: 'draft' }),
    submit: () => { world.applications[0].status = 'submitted'; },
    deleteDraft: () => { world.applications = []; },
    moveDeadline: (offset) => { world.scholarships.get('s1').deadline = dayAt(offset); },
    // Nơi gọi chỉ báo "quan hệ vừa đổi", như saved.service / application.service
    refresh: () => notificationService.generateDeadlineReminders({ userId: user, now: NOW }),
    bell: (now = NOW) => notificationService.getAll(user, { now }),
  };
  return { world, ...actions };
}

const deadlineItems = ({ data }) => data.filter((item) => item.type === 'deadline');

test('lưu → tạo nháp → nộp: nhắc chuyển sang đơn nháp rồi biến mất khi nộp, job không tạo mốc mới', async () => {
  const s = setup({ deadlineIn: 10 });
  s.save();
  await s.refresh();
  let items = deadlineItems(await s.bell());
  assert.deepEqual(items.map((n) => [n.milestone, n.application_id]), [[14, null]]);

  s.createDraft();
  await s.refresh();
  items = deadlineItems(await s.bell());
  assert.deepEqual(items.map((n) => [n.milestone, n.application_id]), [[14, 'a1']], 'nháp thắng mục đã lưu');

  s.submit();
  assert.deepEqual(deadlineItems(await s.bell()), [], 'đã nộp thì thôi nhắc dù vẫn còn lưu');

  const before = s.world.notifications.length;
  await notificationService.generateDeadlineReminders({ now: daysLater(4) }); // còn 6 ngày → mốc 7
  assert.equal(s.world.notifications.length, before, 'job không tạo mốc mới cho học bổng đã nộp đơn');
  assert.deepEqual(deadlineItems(await s.bell(daysLater(4))), []);
});

test('lưu → bỏ lưu (không có nháp): nhắc ẩn ngay', async () => {
  const s = setup();
  s.save();
  await s.refresh();
  assert.equal(deadlineItems(await s.bell()).length, 1);
  s.unsave();
  const bell = await s.bell();
  assert.deepEqual(deadlineItems(bell), []);
  assert.equal(bell.unread, 0);
});

test('lưu + nháp → xóa nháp: nhắc quay về mục đã lưu; không lưu thì ẩn', async () => {
  const s = setup();
  s.save();
  s.createDraft();
  await s.refresh();
  s.deleteDraft();
  assert.deepEqual(deadlineItems(await s.bell()).map((n) => n.application_id), [null]);

  s.unsave();
  assert.deepEqual(deadlineItems(await s.bell()), []);
});

test('chỉ có nháp (không lưu) → xóa nháp: nhắc ẩn', async () => {
  const s = setup();
  s.createDraft();
  await s.refresh();
  assert.deepEqual(deadlineItems(await s.bell()).map((n) => n.application_id), ['a1']);
  s.deleteDraft();
  assert.deepEqual(deadlineItems(await s.bell()), []);
});

test('admin dời hạn: mốc của hạn cũ không hiện, nhắc lại 14/7/1 theo hạn mới', async () => {
  const s = setup({ deadlineIn: 5 });
  s.save();
  await s.refresh();
  assert.deepEqual(deadlineItems(await s.bell()).map((n) => n.milestone), [7]);

  s.moveDeadline(12);
  const items = deadlineItems(await s.bell());
  assert.deepEqual(items.map((n) => [n.milestone, n.days_left]), [[14, 12]], 'mở chuông là có mốc của hạn mới');
  assert.equal(items[0].read_at, null);
  const days = s.world.notifications.map((n) => n.deadline_day).sort();
  assert.deepEqual(days, [addDays(TODAY, 5), addDays(TODAY, 12)]);
});

test('dời hạn ra xa hơn 14 ngày: nhắc của hạn cũ biến mất, chưa có mốc mới thì chuông trống', async () => {
  const s = setup({ deadlineIn: 5 });
  s.save();
  await s.refresh();
  assert.deepEqual(deadlineItems(await s.bell()).map((n) => n.milestone), [7]);

  s.moveDeadline(30);
  assert.deepEqual(deadlineItems(await s.bell()), []);
});

test('dời hạn rồi dời về hạn cũ: chỉ hiện mốc của hạn đang áp dụng, không hiện mốc của hạn trung gian', async () => {
  const s = setup({ deadlineIn: 12 });
  s.save();
  await s.refresh();
  s.moveDeadline(5);
  assert.deepEqual(deadlineItems(await s.bell()).map((n) => [n.milestone, n.days_left]), [[7, 5]]);

  s.moveDeadline(12);
  assert.deepEqual(deadlineItems(await s.bell()).map((n) => [n.milestone, n.days_left]), [[14, 12]]);
});

test('gia hạn sang đợt mới (cùng id): nhắc lại từ mốc 14, không hiện mốc đã đọc của đợt cũ', async () => {
  const s = setup({ deadlineIn: 1 });
  s.save();
  await s.refresh();
  const [old] = deadlineItems(await s.bell());
  assert.equal(old.milestone, 1);
  await notificationService.markRead('u1', old.id);

  s.moveDeadline(365); // nguồn ra đợt năm sau, giữ nguyên dòng học bổng
  const later = daysLater(365 - 14);
  await notificationService.generateDeadlineReminders({ now: later });
  const items = deadlineItems(await s.bell(later));
  assert.deepEqual(items.map((n) => [n.milestone, n.days_left, n.read_at]), [[14, 14, null]]);
});

test('job chạy lại nhiều lần không tạo trùng; chuông đủ mốc thì không ghi DB', async () => {
  const s = setup({ deadlineIn: 3 });
  s.save();
  await notificationService.generateDeadlineReminders({ now: NOW });
  await notificationService.generateDeadlineReminders({ now: NOW });
  assert.equal(s.world.notifications.length, 1);

  const callsBefore = s.world.insertCalls;
  await s.bell();
  await s.bell();
  assert.equal(s.world.insertCalls, callsBefore, 'mở chuông khi đã đủ mốc không upsert');
});

test('job lỡ giờ: mở chuông tự ghi bù mốc còn thiếu', async () => {
  const s = setup({ deadlineIn: 6 });
  s.save();
  const items = deadlineItems(await s.bell());
  assert.deepEqual(items.map((n) => n.milestone), [7]);
  assert.equal(s.world.notifications.length, 1);
});

test('học bổng admin tắt: nhắc ẩn, job không tạo', async () => {
  const s = setup();
  s.save();
  await s.refresh();
  s.world.scholarships.get('s1').is_active = false;
  assert.deepEqual(deadlineItems(await s.bell()), []);
});

test('job cho mọi người: 1200 người đã lưu → đủ 1200 nhắc, ghi theo từng phần', async () => {
  const s = setup({ deadlineIn: 3 });
  for (let i = 0; i < 1200; i += 1) s.world.saved.push({ user_id: `bulk${i}`, scholarship_id: 's1' });
  const count = await notificationService.generateDeadlineReminders({ now: NOW });
  assert.equal(count, 1200);
  assert.equal(s.world.notifications.length, 1200);
  assert.equal(s.world.insertCalls, Math.ceil(1200 / NOTIFICATION_INSERT_CHUNK));
});
