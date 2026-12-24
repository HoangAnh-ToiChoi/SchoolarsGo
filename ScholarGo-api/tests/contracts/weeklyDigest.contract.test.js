import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Email tóm tắt tuần (B11): chỉ gom loại người dùng chọn "gom mail thứ Hai", giành quyền trước khi xếp vào hàng đợi
// email_outbox, xếp lỗi thì trả quyền, hết học bổng mở thì không gửi. Link hủy chuyển kênh digest → chỉ chuông.
const digestModelRef = mockService(srcUrl('models/digest.model.js'));
const preferenceModelRef = mockService(srcUrl('models/notificationPreference.model.js'));
const outboxRef = mockService(srcUrl('services/emailOutbox.service.js'));

const { default: weeklyDigest } = await import('~/services/weeklyDigest.service.js');
const { createUnsubscribeToken } = await import('~/utils/unsubscribeToken.js');

const NOW = new Date('2026-12-15T03:00:00Z'); // thứ Ba, tuần bắt đầu thứ Hai 14/12
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';

const scholarship = (id, fields = {}) => ({ id, slug: id, title: `HB ${id}`, provider: 'P', deadline: '2027-01-31', is_active: true, ...fields });
const row = (id, userId, level, s) => ({
  id, user_id: userId, type: 'new_match', match_level: level, match_reasons: null, alert_filters: null,
  users: { email: `${userId}@mail.test`, full_name: 'A' }, scholarships: s,
});

let pending;
let prefs;
let claimed;
let released;
let queued;
let upserts;
beforeEach(() => {
  pending = [row('n1', U1, 1, scholarship('a')), row('n2', U1, 3, scholarship('b'))];
  prefs = [];
  claimed = [];
  released = [];
  queued = [];
  upserts = [];
  digestModelRef.current = {
    async findPending() {
      return pending;
    },
    async findRecentForUser(userId) {
      return pending.filter(item => item.user_id === userId);
    },
    async claim(ids) {
      claimed.push(...ids);
      return ids;
    },
    async release(ids) {
      released.push(...ids);
    },
  };
  preferenceModelRef.current = {
    async findByUsers(userIds) {
      return prefs.filter(item => userIds.includes(item.user_id));
    },
    async findByUser(userId) {
      return prefs.find(item => item.user_id === userId) ?? null;
    },
    async upsert(userId, values) {
      upserts.push({ userId, values });
      return { user_id: userId, ...values };
    },
  };
  outboxRef.current = {
    async enqueue(mails) {
      queued.push(...mails);
      return mails.length;
    },
  };
});

test('một mail mỗi người vào hàng đợi: đủ nhóm bộ lọc + thói quen, header hủy một chạm, khóa chống trùng theo tuần', async () => {
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });

  assert.deepEqual(result, { users: 1, queued: 1 });
  assert.deepEqual(claimed, ['n1', 'n2']);
  const mail = queued[0];
  assert.equal(mail.to_email, `${U1}@mail.test`);
  assert.equal(mail.dedupe_key, `digest:${U1}:2026-12-14`);
  assert.match(mail.body_text, /HB a/);
  assert.match(mail.body_text, /HB b/);
  assert.match(mail.body_text, /Có thể bạn quan tâm/);
  assert.equal(mail.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.match(mail.headers['List-Unsubscribe'], /\/api\/digest\/unsubscribe\?token=/);
});

test('loại người dùng chọn "chỉ chuông" hoặc "mail ngay" không vào mail tóm tắt và không bị giành', async () => {
  prefs = [{ user_id: U1, filter: 'bell', interest: 'instant' }];
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });
  assert.deepEqual(result, { users: 1, queued: 0 });
  assert.equal(claimed.length, 0);
});

test('chỉ còn học bổng quá hạn / đã tắt: giữ dấu đã giành, không gửi', async () => {
  pending = [
    row('n3', U2, 1, scholarship('qua-han', { deadline: '2026-12-01' })),
    row('n4', U2, 1, scholarship('da-tat', { is_active: false })),
  ];
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });

  assert.deepEqual(result, { users: 1, queued: 0 });
  assert.deepEqual(claimed.sort(), ['n3', 'n4']);
  assert.equal(released.length, 0);
});

test('xếp hàng đợi lỗi: trả lại quyền để lượt sau làm lại', async () => {
  outboxRef.current.enqueue = async function enqueue() {
    throw new Error('db down');
  };
  await assert.rejects(weeklyDigest.sendWeeklyDigest({ now: NOW }), /db down/);
  assert.deepEqual(released.sort(), ['n1', 'n2']);
});

test('server khác đã giành hết: không xếp mail nào', async () => {
  digestModelRef.current.claim = async function claim() {
    return [];
  };
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });
  assert.equal(result.queued, 0);
  assert.equal(queued.length, 0);
});

test('học bổng có ở nhiều mức chỉ xuất hiện một lần, ở nhóm mức nhỏ nhất', async () => {
  const same = scholarship('chung');
  pending = [row('n2', U1, 3, same), row('n1', U1, 1, same)];
  await weeklyDigest.sendWeeklyDigest({ now: NOW });
  assert.equal(queued[0].body_text.match(/HB chung/g).length, 1);
  assert.doesNotMatch(queued[0].body_text, /Có thể bạn quan tâm/);
});

test('mô phỏng: xếp mail của đúng một người, không giành quyền; không có gì thì báo rỗng', async () => {
  const preview = await weeklyDigest.sendPreview(U1, { now: NOW });
  assert.equal(preview.queued, 1);
  assert.equal(claimed.length, 0);
  assert.match(queued[0].dedupe_key, new RegExp(`^digestPreview:${U1}:`));

  const empty = await weeklyDigest.sendPreview(U2, { now: NOW });
  assert.deepEqual([empty.queued, empty.skipped], [0, 'empty']);
});

test('unsubscribe: token đúng chuyển các loại "gom thứ Hai" sang "chỉ chuông"; token sai / bị sửa trả false', async () => {
  assert.equal(await weeklyDigest.unsubscribe(createUnsubscribeToken(U1)), true);
  assert.deepEqual(upserts[0], { userId: U1, values: { deadline: 'instant', filter: 'bell', profile: 'off', interest: 'bell' } });
  assert.equal(await weeklyDigest.unsubscribe('rac'), false);
  const forged = `${U1}.${'0'.repeat(64)}`;
  assert.equal(await weeklyDigest.unsubscribe(forged), false);
});
