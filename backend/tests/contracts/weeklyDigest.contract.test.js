import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, mockServiceFunctions, srcUrl } from './helpers/mockService.js';

// Email tóm tắt tuần (B11): giành quyền trước khi gửi, gửi lỗi thì trả quyền, tắt email / hết học bổng mở thì không gửi.
const digestModelRef = mockService(srcUrl('models/digest.model.js'));
const mailRef = mockServiceFunctions(srcUrl('configs/nodemailer.js'), ['isMailConfigured', 'sendMail']);

const { default: weeklyDigest } = await import('~/services/weeklyDigest.service.js');
const { createUnsubscribeToken } = await import('~/utils/unsubscribeToken.js');

const NOW = new Date('2026-12-15T03:00:00Z');
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';

const scholarship = (id, fields = {}) => ({ id, slug: id, title: `HB ${id}`, provider: 'P', deadline: '2027-01-31', is_active: true, ...fields });
const row = (id, userId, level, s) => ({ id, user_id: userId, match_level: level, users: { email: `${userId}@mail.test`, full_name: 'A' }, scholarships: s });

let pending;
let optedOut;
let claimed;
let released;
let sentMails;
beforeEach(() => {
  pending = [row('n1', U1, 1, scholarship('a')), row('n2', U1, 2, scholarship('b'))];
  optedOut = [];
  claimed = [];
  released = [];
  sentMails = [];
  digestModelRef.current = {
    async findPending() {
      return pending;
    },
    async findOptedOut() {
      return optedOut;
    },
    async claim(ids) {
      claimed.push(...ids);
      return ids;
    },
    async release(ids) {
      released.push(...ids);
    },
    async disableDigest(userId) {
      return userId === U1;
    },
  };
  mailRef.current = {
    isMailConfigured() {
      return true;
    },
    async sendMail(mail) {
      sentMails.push(mail);
      return true;
    },
  };
});

test('gửi một email mỗi người, đủ hai nhóm, kèm header hủy một chạm', async () => {
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });

  assert.deepEqual(result, { users: 1, sent: 1 });
  assert.deepEqual(claimed, ['n1', 'n2']);
  assert.equal(sentMails[0].to, `${U1}@mail.test`);
  assert.match(sentMails[0].text, /HB a/);
  assert.match(sentMails[0].text, /HB b/);
  assert.equal(sentMails[0].headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.match(sentMails[0].headers['List-Unsubscribe'], /\/api\/digest\/unsubscribe\?token=/);
});

test('chưa cấu hình mail: không giành quyền, không gửi', async () => {
  mailRef.current.isMailConfigured = () => false;
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });
  assert.equal(result.sent, 0);
  assert.equal(claimed.length, 0);
});

test('người đã tắt email hoặc chỉ còn học bổng quá hạn / đã tắt: giữ dấu đã giành, không gửi', async () => {
  pending = [
    row('n1', U1, 1, scholarship('a')),
    row('n3', U2, 1, scholarship('qua-han', { deadline: '2026-12-01' })),
    row('n4', U2, 2, scholarship('da-tat', { is_active: false })),
  ];
  optedOut = [U1];
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });

  assert.deepEqual(result, { users: 2, sent: 0 });
  assert.deepEqual(claimed.sort(), ['n1', 'n3', 'n4']);
  assert.equal(released.length, 0);
});

test('gửi lỗi: trả lại quyền để lượt sau gửi lại, không làm hỏng người khác', async (t) => {
  t.mock.method(console, 'warn', () => {});
  pending = [row('n1', U1, 1, scholarship('a')), row('n2', U2, 1, scholarship('b'))];
  mailRef.current.sendMail = async function sendMail(mail) {
    if (mail.to.startsWith(U1)) throw Object.assign(new Error('Gmail từ chối'), { code: 'EENVELOPE' });
    sentMails.push(mail);
    return true;
  };
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });
  assert.deepEqual(result, { users: 2, sent: 1 });
  assert.deepEqual(released, ['n1']);
});

test('server khác đã giành hết (không tìm thấy dòng nào để gửi): không gửi', async () => {
  digestModelRef.current.claim = async function claim() {
    return [];
  };
  const result = await weeklyDigest.sendWeeklyDigest({ now: NOW });
  assert.equal(result.sent, 0);
  assert.equal(sentMails.length, 0);
});

test('học bổng có cả mức 1 và mức 2 chỉ xuất hiện một lần', async () => {
  const same = scholarship('chung');
  pending = [row('n2', U1, 2, same), row('n1', U1, 1, same)];
  await weeklyDigest.sendWeeklyDigest({ now: NOW });
  assert.equal(sentMails[0].text.match(/HB chung/g).length, 1);
});

test('unsubscribe: token đúng tắt email; token sai / bị sửa trả false', async () => {
  assert.equal(await weeklyDigest.unsubscribe(createUnsubscribeToken(U1)), true);
  assert.equal(await weeklyDigest.unsubscribe('rac'), false);
  const forged = `${U1}.${'0'.repeat(64)}`;
  assert.equal(await weeklyDigest.unsubscribe(forged), false);
  assert.equal(await weeklyDigest.unsubscribe(createUnsubscribeToken(U2)), false);
});
