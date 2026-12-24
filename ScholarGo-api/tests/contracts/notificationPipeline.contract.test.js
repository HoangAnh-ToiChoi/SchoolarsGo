import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, mockServiceFunctions, srcUrl } from './helpers/mockService.js';
import { INTEREST_MIN_SCORE, INTEREST_WEEKLY_LIMIT } from '~/constants/interestMatch.js';

// Các mảnh mới của luồng thông báo (docs/notifications/spec.md): hàng đợi mail, kênh thông báo, "Không quan tâm" / bấm mở,
// bộ so khớp mức 3 theo thói quen. Chỉ giả DB và nơi gửi mail; service chạy bản thật.
const outboxModelRef = mockService(srcUrl('models/emailOutbox.model.js'));
const preferenceModelRef = mockService(srcUrl('models/notificationPreference.model.js'));
const notificationModelRef = mockService(srcUrl('models/notification.model.js'));
const forYouModelRef = mockService(srcUrl('models/forYou.model.js'));
const alertMatchModelRef = mockService(srcUrl('models/alertMatch.model.js'));
const profileMatchModelRef = mockService(srcUrl('models/profileMatch.model.js'));
const mailRef = mockServiceFunctions(srcUrl('configs/email.js'), ['isMailConfigured', 'sendMail']);

const { default: emailOutboxService } = await import('~/services/emailOutbox.service.js');
const { default: preferenceService } = await import('~/services/notificationPreference.service.js');
const { default: feedbackService } = await import('~/services/notificationFeedback.service.js');
const { default: interestMatchService } = await import('~/services/interestMatch.service.js');
const { vnToday } = await import('~/utils/deadline.js');

const NOW = new Date('2026-12-15T03:00:00Z');
const U1 = '11111111-1111-4111-8111-111111111111';

// ---------------------------------------------------------------------------
// Hàng đợi mail
// ---------------------------------------------------------------------------

let sent;
let marks;
const setupOutbox = (mails) => {
  sent = [];
  marks = [];
  mailRef.current = {
    isMailConfigured: () => true,
    async sendMail(mail) {
      if (mail.to.startsWith('loi')) throw new Error('Brevo từ chối');
      sent.push(mail);
    },
  };
  outboxModelRef.current = {
    claim: async () => mails,
    markSent: async (id) => marks.push({ id, status: 'sent' }),
    markFailed: async (id, info) => marks.push({ id, ...info }),
  };
};
const mail = (id, toEmail, attempts = 1) => ({ id, to_email: toEmail, subject: 'S', html: '<p>h</p>', body_text: 't', headers: null, attempts });

test('outbox: gửi được thì đánh dấu sent; một mail lỗi không chặn mail khác', async () => {
  setupOutbox([mail('m1', 'a@x.test'), mail('m2', 'loi@x.test')]);
  const result = await emailOutboxService.processBatch({ now: NOW });

  assert.deepEqual(result, { claimed: 2, sent: 1, retried: 1, failed: 0, skipped: null });
  assert.equal(sent[0].to, 'a@x.test');
  assert.deepEqual(marks.map((m) => [m.id, m.status]), [['m1', 'sent'], ['m2', 'pending']]);
});

test('outbox: lần thử thứ n lỗi thì hẹn lại theo 1 / 5 / 30 / 120 phút, lần thứ 5 lỗi thì bỏ (failed)', async () => {
  const waits = [];
  for (const attempts of [1, 2, 3, 4]) {
    setupOutbox([mail('m', 'loi@x.test', attempts)]);
    await emailOutboxService.processBatch({ now: NOW });
    waits.push((Date.parse(marks[0].nextAttemptAt) - NOW.getTime()) / 60000);
  }
  assert.deepEqual(waits, [1, 5, 30, 120]);

  setupOutbox([mail('m', 'loi@x.test', 5)]);
  const result = await emailOutboxService.processBatch({ now: NOW });
  assert.equal(result.failed, 1);
  assert.equal(marks[0].status, 'failed');
  assert.match(marks[0].lastError, /Brevo từ chối/);
});

test('outbox: chưa cấu hình mail thì không lấy dòng nào ra (giữ nguyên hàng đợi)', async () => {
  setupOutbox([mail('m1', 'a@x.test')]);
  let claimed = false;
  outboxModelRef.current.claim = async () => { claimed = true; return []; };
  mailRef.current.isMailConfigured = () => false;
  const result = await emailOutboxService.processBatch({ now: NOW });
  assert.equal(result.skipped, 'mail_off');
  assert.equal(claimed, false);
});

test('outbox: enqueue trả số mail mới xếp (trùng dedupe_key thì DB bỏ qua)', async () => {
  outboxModelRef.current = { enqueue: async (mails) => mails.slice(0, 1) };
  assert.equal(await emailOutboxService.enqueue([{ dedupe_key: 'a' }, { dedupe_key: 'a' }]), 1);
});

// ---------------------------------------------------------------------------
// Kênh thông báo
// ---------------------------------------------------------------------------

let stored;
let consent;
beforeEach(() => {
  stored = null;
  consent = false;
  preferenceModelRef.current = {
    findByUser: async () => stored,
    findAiConsent: async () => consent,
    findByUsers: async () => (stored ? [stored] : []),
    async upsert(userId, values) {
      stored = { user_id: userId, ...values };
      return stored;
    },
  };
});

test('kênh: chưa có dòng thì dùng mặc định (nhắc hạn mail ngay, bộ lọc + thói quen gom thứ Hai, hồ sơ tắt)', async () => {
  const prefs = await preferenceService.getForUser(U1);
  assert.deepEqual(prefs, { deadline: 'instant', filter: 'digest', profile: 'off', interest: 'digest', ai_consent: false });
});

test('kênh: bật "hợp hồ sơ" khi chưa đồng ý AI đọc hồ sơ → 409, không ghi gì', async () => {
  await assert.rejects(preferenceService.update(U1, { profile: 'digest' }), (err) => err.statusCode === 409);
  assert.equal(stored, null);
});

test('kênh: đổi một phần giữ các loại còn lại; đã đồng ý AI thì bật được hồ sơ', async () => {
  consent = true;
  const prefs = await preferenceService.update(U1, { profile: 'instant', interest: 'off' });
  assert.deepEqual(prefs, { deadline: 'instant', filter: 'digest', profile: 'instant', interest: 'off', ai_consent: true });
});

test('kênh: dropMuted bỏ đúng loại người dùng tắt, giữ loại khác', async () => {
  stored = { user_id: U1, interest: 'off' };
  const rows = [
    { user_id: U1, type: 'deadline' },
    { user_id: U1, type: 'new_match', match_level: 1 },
    { user_id: U1, type: 'new_match', match_level: 3 },
  ];
  const kept = await preferenceService.dropMuted(rows);
  assert.deepEqual(kept.map((row) => row.match_level ?? 'deadline'), ['deadline', 1]);
});

// ---------------------------------------------------------------------------
// Bấm mở / "Không quan tâm"
// ---------------------------------------------------------------------------

const setupFeedback = (level) => {
  const calls = [];
  notificationModelRef.current = {
    markOpened: async (userId, id) => (id === 'mine' ? { id } : null),
    findLevel: async (userId, id) => (id === 'mine' ? { match_level: level } : null),
    dismiss: async (userId, id) => calls.push({ userId, id }),
  };
  return calls;
};

test('bấm mở: của mình thì ghi nhận; không phải của mình / không có → 404', async () => {
  setupFeedback(1);
  assert.deepEqual(await feedbackService.open(U1, 'mine', NOW), { id: 'mine' });
  await assert.rejects(feedbackService.open(U1, 'khac', NOW), (err) => err.statusCode === 404);
});

test('"Không quan tâm": chỉ gợi ý mức 2 / 3; mức 1 (bộ lọc tự đặt) → 400; không có → 404', async () => {
  const calls = setupFeedback(3);
  await feedbackService.dismiss(U1, 'mine', NOW);
  assert.deepEqual(calls, [{ userId: U1, id: 'mine' }]);

  setupFeedback(1);
  await assert.rejects(feedbackService.dismiss(U1, 'mine', NOW), (err) => err.statusCode === 400);
  await assert.rejects(feedbackService.dismiss(U1, 'khac', NOW), (err) => err.statusCode === 404);
});

// ---------------------------------------------------------------------------
// Mức 3: thói quen xem
// ---------------------------------------------------------------------------

const JAPAN = { id: 'jp-old', country: 'Japan', coverage: 'full', university: 'Tokyo', provider: 'MEXT', degree: 'Master', field_of_study: 'IT' };
const candidate = (id, fields = {}) => ({ ...JAPAN, id, title: id, min_gpa: null, min_ielts: null, eligible_nationalities: null, max_age: null, ...fields });

const setupInterest = ({ views = 12, used = 0, dismissed = [], interest = 'digest', notified = [] } = {}) => {
  stored = { user_id: U1, interest };
  const today = vnToday(NOW);
  forYouModelRef.current = {
    findRecentlyActiveUserIds: async () => [U1, U1],
    findCandidatesByIds: async (ids) => [candidate('jp1'), candidate('jp2'), candidate('jp3'), candidate('jp4'), candidate('de1', { country: 'Germany', university: 'TUM', provider: 'DAAD', coverage: 'partial', field_of_study: 'Art' })].filter((s) => ids.includes(s.id)),
    findProfile: async () => null,
    findViewsSince: async () => Array.from({ length: views }, () => ({ viewed_on: today, scholarships: JAPAN })),
    findSearchesSince: async () => [],
    findSavedSince: async () => [],
    findApplicationsSince: async () => [],
    findDismissedSince: async () => dismissed,
    findTakenScholarshipIds: async () => [],
  };
  alertMatchModelRef.current = { findNotifiedPairs: async () => notified };
  profileMatchModelRef.current = { findUsedSince: async () => Array.from({ length: used }, () => ({ user_id: U1 })) };
};
const SCHOLARSHIPS = ['jp1', 'jp2', 'jp3', 'jp4', 'de1'].map((id) => ({ id }));

test('mức 3: hay xem học bổng Nhật thì báo học bổng Nhật mới (điểm cao), không báo học bổng khác hẳn; tối đa 3 / tuần', async () => {
  setupInterest();
  const rows = await interestMatchService.collect(SCHOLARSHIPS, NOW);

  assert.equal(rows.length, INTEREST_WEEKLY_LIMIT);
  assert.ok(rows.every((row) => row.scholarship_id.startsWith('jp') && row.match_level === 3));
  assert.ok(rows.every((row) => row.match_score >= INTEREST_MIN_SCORE));
  assert.ok(rows.every((row) => row.match_reasons.length === 1), 'kèm lý do để chuông / mail ghi "vì sao"');
});

test('mức 3: chưa đủ dữ liệu (ít lượt xem) thì không đoán', async () => {
  setupInterest({ views: 3 });
  assert.deepEqual(await interestMatchService.collect(SCHOLARSHIPS, NOW), []);
});

test('mức 3: đã dùng hết lượt tuần / tắt loại này / cặp đã báo thì không báo', async () => {
  setupInterest({ used: INTEREST_WEEKLY_LIMIT });
  assert.deepEqual(await interestMatchService.collect(SCHOLARSHIPS, NOW), []);

  setupInterest({ interest: 'off' });
  assert.deepEqual(await interestMatchService.collect(SCHOLARSHIPS, NOW), []);

  const notified = ['jp1', 'jp2', 'jp3'].map((id) => ({ user_id: U1, scholarship_id: id }));
  setupInterest({ notified });
  const rows = await interestMatchService.collect(SCHOLARSHIPS, NOW);
  assert.deepEqual(rows.map((row) => row.scholarship_id), ['jp4']);
});

test('mức 3: bấm "Không quan tâm" học bổng Nhật nhiều lần kéo điểm Nhật xuống dưới ngưỡng', async () => {
  const dismissedAt = NOW.toISOString();
  const dismissed = Array.from({ length: 5 }, () => ({ dismissed_at: dismissedAt, scholarships: JAPAN }));
  setupInterest({ dismissed });
  assert.deepEqual(await interestMatchService.collect(SCHOLARSHIPS, NOW), []);
});
