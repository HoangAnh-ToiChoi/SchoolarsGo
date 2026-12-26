import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, mockServiceFunctions, srcUrl } from './helpers/mockService.js';
import { COMEBACK_MAX_SCHOLARSHIPS } from '~/constants/notificationMatching.js';

// Các mảnh dùng chung của thông báo (docs/notifications/spec.md): mail, kênh, link hủy, "Không quan tâm" / bấm mở, mời quay lại.
// Chỉ giả DB và nơi gửi mail; service chạy bản thật: services/notification/mail.service.js, services/notification/preference.service.js,
// services/notification/notification.service.js, services/notification/comeback.service.js,
// services/notification/comebackMatch.service.js
const mailModelRef = mockService(srcUrl('models/notification/mail.model.js'));
const preferenceModelRef = mockService(srcUrl('models/notification/preference.model.js'));
const notificationModelRef = mockService(srcUrl('models/notification/notification.model.js'));
const comebackModelRef = mockService(srcUrl('models/notification/comeback.model.js'));
const cleanupModelRef = mockService(srcUrl('models/cleanup/cleanup.model.js'));
const forYouModelRef = mockService(srcUrl('models/forYou/forYou.model.js'));
const mailRef = mockServiceFunctions(srcUrl('configs/email.js'), ['isMailConfigured', 'sendMail']);

const { default: mailService } = await import('~/services/notification/mail.service.js');
const { default: preferenceService } = await import('~/services/notification/preference.service.js');
const { default: notificationService } = await import('~/services/notification/notification.service.js');
const { default: comebackService } = await import('~/services/notification/comeback.service.js');
const { default: comebackMatchService } = await import('~/services/notification/comebackMatch.service.js');
const { default: cleanupService } = await import('~/services/cleanup/cleanup.service.js');
const { createUnsubscribeToken } = await import('~/utils/notification/unsubscribeToken.js');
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
  mailModelRef.current = {
    claim: async () => mails,
    markSent: async (id) => marks.push({ id, status: 'sent' }),
    markFailed: async (id, info) => marks.push({ id, ...info }),
  };
};
const mail = (id, toEmail, attempts = 1) => ({ id, to_email: toEmail, subject: 'S', html: '<p>h</p>', body_text: 't', headers: null, attempts });

test('outbox: gửi được thì đánh dấu sent; một mail lỗi không chặn mail khác', async () => {
  setupOutbox([mail('m1', 'a@x.test'), mail('m2', 'loi@x.test')]);
  const result = await mailService.sendQueued({ now: NOW });

  assert.deepEqual(result, { claimed: 2, sent: 1, retried: 1, failed: 0, skipped: null });
  assert.equal(sent[0].to, 'a@x.test');
  assert.deepEqual(marks.map((m) => [m.id, m.status]), [['m1', 'sent'], ['m2', 'pending']]);
});

test('outbox: lần thử thứ n lỗi thì hẹn lại theo 1 / 5 / 30 / 120 phút, lần thứ 5 lỗi thì bỏ (failed)', async () => {
  const waits = [];
  for (const attempts of [1, 2, 3, 4]) {
    setupOutbox([mail('m', 'loi@x.test', attempts)]);
    await mailService.sendQueued({ now: NOW });
    waits.push((Date.parse(marks[0].nextAttemptAt) - NOW.getTime()) / 60000);
  }
  assert.deepEqual(waits, [1, 5, 30, 120]);

  setupOutbox([mail('m', 'loi@x.test', 5)]);
  const result = await mailService.sendQueued({ now: NOW });
  assert.equal(result.failed, 1);
  assert.equal(marks[0].status, 'failed');
  assert.match(marks[0].lastError, /Brevo từ chối/);
});

test('outbox: chưa cấu hình mail thì không lấy dòng nào ra (giữ nguyên hàng đợi)', async () => {
  setupOutbox([mail('m1', 'a@x.test')]);
  let claimed = false;
  mailModelRef.current.claim = async () => { claimed = true; return []; };
  mailRef.current.isMailConfigured = () => false;
  const result = await mailService.sendQueued({ now: NOW });
  assert.equal(result.skipped, 'mail_off');
  assert.equal(claimed, false);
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

test('kênh: chưa có dòng thì dùng mặc định (nhắc hạn, bộ lọc, mời quay lại: chuông + mail; hồ sơ tắt)', async () => {
  const prefs = await preferenceService.getForUser(U1);
  assert.deepEqual(prefs, { deadline: 'instant', filter: 'instant', profile: 'off', interest: 'instant', ai_consent: false });
});

test('kênh: bật "hợp hồ sơ" khi chưa đồng ý AI đọc hồ sơ → 409, không ghi gì', async () => {
  await assert.rejects(preferenceService.update(U1, { profile: 'bell' }), (err) => err.statusCode === 409);
  assert.equal(stored, null);
});

test('kênh: đổi một phần giữ các loại còn lại; đã đồng ý AI thì bật được hồ sơ', async () => {
  consent = true;
  const prefs = await preferenceService.update(U1, { profile: 'instant', interest: 'off' });
  assert.deepEqual(prefs, { deadline: 'instant', filter: 'instant', profile: 'instant', interest: 'off', ai_consent: true });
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
  assert.deepEqual(await notificationService.open(U1, 'mine', NOW), { id: 'mine' });
  await assert.rejects(notificationService.open(U1, 'khac', NOW), (err) => err.statusCode === 404);
});

test('"Không quan tâm": chỉ gợi ý mức 2 / 3; mức 1 (bộ lọc tự đặt) → 400; không có → 404', async () => {
  const calls = setupFeedback(3);
  await notificationService.dismiss(U1, 'mine', NOW);
  assert.deepEqual(calls, [{ userId: U1, id: 'mine' }]);

  setupFeedback(1);
  await assert.rejects(notificationService.dismiss(U1, 'mine', NOW), (err) => err.statusCode === 400);
  await assert.rejects(notificationService.dismiss(U1, 'khac', NOW), (err) => err.statusCode === 404);
});

test('link hủy trong mail: loại gợi ý đang gửi mail chuyển sang chỉ chuông, nhắc hạn giữ nguyên, loại đã tắt không bị bật lại; token sai → false', async () => {
  stored = { user_id: U1, deadline: 'instant', filter: 'instant', profile: 'off', interest: 'instant' };
  assert.equal(await preferenceService.unsubscribe(createUnsubscribeToken(U1)), true);
  assert.deepEqual(stored, { user_id: U1, deadline: 'instant', filter: 'bell', profile: 'off', interest: 'bell' });
  assert.equal(await preferenceService.unsubscribe('rac'), false);
  assert.equal(await preferenceService.unsubscribe(`${U1}.${'0'.repeat(64)}`), false);
});

// ---------------------------------------------------------------------------
// Viết mail và xếp hàng đợi
// ---------------------------------------------------------------------------

let queued;
let mailedIds;
const setupQueue = () => {
  queued = [];
  mailedIds = [];
  mailModelRef.current = {
    findRecipients: async (ids) => ids.map((id) => ({ id, email: `${id}@mail.test`, full_name: 'A' })),
    enqueue: async (mails) => { queued.push(...mails); return mails.length; },
  };
  notificationModelRef.current = { markMailed: async (ids) => mailedIds.push(...ids) };
};
const scholarship = (id, fields = {}) => ({ id, slug: id, title: `HB ${id}`, provider: 'P', deadline: '2026-12-20', ...fields });
const mailRow = (id, fields) => ({ id, user_id: U1, type: 'new_match', application_id: null, scholarships: scholarship(id), ...fields });

test('mail Chủ nhật: mức 1 và mức 2 gộp MỘT mail, chia hai nhóm, có link và header hủy một chạm, escape HTML', async () => {
  consent = true;
  stored = { user_id: U1, profile: 'instant' };
  setupQueue();
  const rows = [
    mailRow('a', { match_level: 1, alert_filters: { country: 'Japan' }, scholarships: scholarship('a', { title: '<b>HB a</b>' }) }),
    mailRow('b', { match_level: 2, match_reasons: ['Đúng ngành'] }),
  ];
  assert.equal(await mailService.queue('new_match', rows, NOW), 1);

  const [mailOut] = queued;
  assert.equal(mailOut.kind, 'new_match');
  assert.equal(mailOut.subject, 'Học bổng mới');
  assert.match(mailOut.body_text, /Khớp bộ lọc bạn theo dõi[\s\S]*Japan[\s\S]*Hợp với hồ sơ của bạn[\s\S]*Đúng ngành/);
  assert.match(mailOut.html, /&lt;b&gt;HB a/);
  assert.match(mailOut.headers['List-Unsubscribe'], /\/api\/notifications\/unsubscribe\?token=/);
  assert.equal(mailOut.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.deepEqual(mailedIds.sort(), ['a', 'b']);
});

test('mail nhắc hạn: ghi số ngày còn lại thật (không phải mốc), không có link hủy', async () => {
  setupQueue();
  await mailService.queue('deadline', [mailRow('a', { type: 'deadline', milestone: 7, deadline_day: '2026-12-20' })], NOW);
  assert.equal(queued[0].subject, 'Học bổng sắp tới hạn');
  assert.match(queued[0].body_text, /Còn 5 ngày tới hạn/);
  assert.equal(queued[0].headers, null);
  assert.doesNotMatch(queued[0].body_text, /unsubscribe/);
  assert.equal('next_attempt_at' in queued[0], false, 'không hẹn giờ thì gửi ngay');

  await mailService.queue('deadline', [mailRow('b', { type: 'deadline', milestone: 7, deadline_day: '2026-12-20' })], NOW, { sendAt: new Date('2026-12-15T08:00:00+07:00') });
  assert.equal(queued[1].next_attempt_at, '2026-12-15T01:00:00.000Z', 'job 2:00 hẹn mail tới 8:00 giờ VN');
});

test('mail thử: có nhãn [Test], gửi cả khi kênh đang tắt, không đánh dấu thông báo nào', async () => {
  stored = { user_id: U1, filter: 'off' };
  setupQueue();
  assert.equal(await mailService.queueSample('new_match', U1, [scholarship('a'), scholarship('b')], NOW), 1);
  assert.equal(queued[0].subject, '[Test] Học bổng mới');
  assert.match(queued[0].body_text, /HB a[\s\S]*HB b/);
  assert.deepEqual(mailedIds, []);

  await mailService.queueSample('comeback', U1, [scholarship('a')], NOW, { isRandom: false });
  const repeated = queued.pop();
  assert.equal(repeated.subject, '[Test] Học bổng bạn có thể quan tâm');
  assert.notEqual(repeated.body_text.split('\n').slice(0, 4).join(), queued[0].body_text.split('\n').slice(0, 4).join());

  await mailService.queue('deadline', [mailRow('c', { type: 'deadline', milestone: 1, deadline_day: '2026-12-20' })], NOW, { isTest: true });
  assert.equal(queued[1].subject, '[Test] Học bổng sắp tới hạn');
});

test('kênh "chỉ chuông" thì không xếp mail và không đánh dấu đã gửi', async () => {
  stored = { user_id: U1, filter: 'bell' };
  setupQueue();
  assert.equal(await mailService.queue('new_match', [mailRow('a', { match_level: 1 })], NOW), 0);
  assert.deepEqual([queued, mailedIds], [[], []]);
});

test('gửi ngay (nút mô phỏng): chạy lại một lượt sau lô đang gửi dở; lỗi không ném ra ngoài', async () => {
  setupOutbox([]);
  let claims = 0;
  mailModelRef.current = { claim: async () => { claims += 1; return []; } };
  await mailService.sendSoon();
  assert.equal(claims, 2);
  mailModelRef.current = { claim: async () => { throw new Error('DB lỗi'); } };
  await mailService.sendSoon();
});

// ---------------------------------------------------------------------------
// Mức 3: mời quay lại
// ---------------------------------------------------------------------------

const JAPAN = { id: 'jp-old', country: 'Japan', coverage: 'full', university: 'Tokyo', provider: 'MEXT', degree: 'Master', field_of_study: 'IT' };
const candidate = (id, fields = {}) => ({ ...JAPAN, id, title: id, min_gpa: null, min_ielts: null, eligible_nationalities: null, max_age: null, ...fields });
const GERMANY = { country: 'Germany', university: 'TUM', provider: 'DAAD', coverage: 'partial', field_of_study: 'Art' };

const setupComeback = ({ views = 12, dismissed = [], interest = 'instant', notified = [], inactive = [{ id: U1, last_seen: NOW }], unmailed = [] } = {}) => {
  stored = { user_id: U1, interest };
  setupQueue();
  const today = vnToday(NOW);
  comebackModelRef.current = {
    findInactiveUsers: async () => inactive,
    findOpenScholarships: async () => [...['jp1', 'jp2', 'jp3', 'jp4'].map((id) => candidate(id)), candidate('de1', GERMANY)],
  };
  forYouModelRef.current = {
    findProfile: async () => null,
    findViewsSince: async () => Array.from({ length: views }, () => ({ viewed_on: today, scholarships: JAPAN })),
    findSearchesSince: async () => [],
    findSavedSince: async () => [],
    findApplicationsSince: async () => [],
    findDismissedSince: async () => dismissed,
    findTakenScholarshipIds: async () => [],
  };
  const inserted = [];
  Object.assign(notificationModelRef.current, {
    findNotifiedScholarshipIds: async () => notified,
    findUnmailedComebacks: async () => unmailed,
    insertIgnoreDuplicates: async (rows) => {
      inserted.push(...rows);
      return rows.map((row) => ({ ...row, id: row.scholarship_id, scholarships: scholarship(row.scholarship_id) }));
    },
  });
  return inserted;
};

test('mời quay lại: hay xem học bổng Nhật thì gợi ý học bổng Nhật đang mở, tối đa 3 trong một mail, kèm dòng trên chuông', async () => {
  const inserted = setupComeback();
  assert.deepEqual(await comebackService.run(NOW), { checked: 1, created: COMEBACK_MAX_SCHOLARSHIPS, mailed: 1 });
  assert.ok(inserted.every((row) => row.scholarship_id.startsWith('jp') && row.match_level === 3));
  assert.ok(inserted.every((row) => row.match_score === 1 && row.match_reasons[0] === 'Khớp 5/5 tiêu chí'));
  assert.equal(queued[0].kind, 'comeback');
  assert.match(queued[0].headers['List-Unsubscribe'], /unsubscribe/);
  assert.equal(queued[0].subject, 'Học bổng bạn có thể quan tâm');
  assert.doesNotMatch(queued[0].body_text, /Vì bạn/);
});

test('mời quay lại: học bổng đã mở xem trong 30 ngày không vào mail (cả job thật lẫn mô phỏng) nhưng vẫn tính là thói quen', async () => {
  const setupViewed = () => {
    const inserted = setupComeback();
    comebackModelRef.current.findOpenScholarships = async () => [candidate(JAPAN.id), candidate('jp1')];
    return inserted;
  };

  const fromJob = setupViewed();
  await comebackService.run(NOW);
  assert.deepEqual(fromJob.map((row) => row.scholarship_id), ['jp1']);

  const fromSimulation = setupViewed();
  await comebackService.runForUser(U1, NOW);
  assert.deepEqual(fromSimulation.map((row) => row.scholarship_id), ['jp1']);
});

test('mời quay lại: học bổng chưa khớp đủ thì cả mô phỏng lẫn job thật đều không gửi', async () => {
  const options = { notified: ['jp1', 'jp2', 'jp3', 'jp4'] };
  setupComeback(options);
  assert.equal((await comebackService.run(NOW)).created, 0);
  setupComeback(options);
  assert.deepEqual(await comebackService.runForUser(U1, NOW), { created: 0, mailed: 0, skipped: 'no_match', repeatIds: ['jp1', 'jp2', 'jp3'] });
});

test('mời quay lại: Lan hay xem Nhật + IT, hồ sơ muốn Đức + Computer Science: khớp cả hai phía mới gửi', async () => {
  const lan = { target_country: 'Germany', target_major: 'Computer Science', target_degree: 'Master', cv_fields: ['IT'], cv_skills: ['Python'], cv_updated_at: NOW.toISOString(), certificates: [] };
  const other = { university: 'Khác' };
  const setupLan = (profile) => {
    const inserted = setupComeback();
    forYouModelRef.current.findProfile = async () => profile;
    comebackModelRef.current.findOpenScholarships = async () => [
      candidate('jpBusiness', { ...other, field_of_study: 'Business' }),
      candidate('jpPronoun', { ...other, field_of_study: 'Make it happen in Arts' }),
      candidate('deIt', { ...other, country: 'Germany' }),
      candidate('jpIt', other),
    ];
    return inserted;
  };

  const inserted = setupLan(lan);
  await comebackService.run(NOW);
  // Cùng 7/10 tiêu chí: Nhật + IT khớp thói quen nhiều hơn nên đứng trước
  assert.deepEqual(inserted.map((row) => row.scholarship_id), ['jpIt', 'deIt']);

  const onlyCountry = setupLan({ target_country: 'Germany', cv_fields: [], cv_skills: [], cv_updated_at: null, certificates: [] });
  await comebackService.run(NOW);
  assert.deepEqual(onlyCountry.map((row) => row.scholarship_id), ['deIt']);
});

test('luật 10 tiêu chí: khớp hết, hồ sơ trống, "Không quan tâm" hết, học bổng thiếu thông tin', () => {
  const habits = (points) => ({
    groups: { country: new Map([['japan', points]]), condition: new Map([['master', points]]), coverage: new Map([['full', points]]), school: new Map([['tokyo', points]]) },
    fields: new Map([['IT', points]]),
  });
  const match = (points, scholarship) => comebackMatchService.match({ profile: { cv_fields: [], cv_skills: [] }, hasCv: false, interests: habits(points) }, scholarship);

  assert.deepEqual(match(5, JAPAN), { matched: 5, habitCount: 5, score: 1, passed: true, reason: 'Khớp 5/5 tiêu chí' });
  assert.deepEqual(match(-3, JAPAN), { matched: 0, habitCount: 0, score: 0, passed: false, reason: 'Khớp 0/0 tiêu chí' });
  assert.equal(match(5, { country: null, degree: null, coverage: null, field_of_study: null }).matched, 0);

  // Đúng mốc 3 thói quen + 2 hồ sơ thì gửi; đủ thói quen mà hồ sơ chỉ khớp 1 thì không
  const profile = { target_country: 'Germany', target_major: 'Computer Science', target_degree: 'Master', cv_fields: ['IT'], cv_skills: ['Python'] };
  const matchFull = (country) => comebackMatchService.match({ profile, hasCv: true, interests: habits(5) }, { ...JAPAN, country, field_of_study: 'Business' });
  const enough = matchFull('Germany');
  const lacking = matchFull('France');
  assert.deepEqual([enough.habitCount, enough.matched, enough.passed], [3, 5, true]);
  assert.deepEqual([lacking.habitCount, lacking.matched, lacking.passed], [3, 4, false]);
});

test('mời quay lại: chỉ chuông thì có dòng trên chuông, không mail; không ai nghỉ đủ lâu thì không làm gì', async () => {
  setupComeback({ interest: 'bell' });
  assert.deepEqual(await comebackService.run(NOW), { checked: 1, created: 3, mailed: 0 });
  setupComeback({ inactive: [] });
  assert.deepEqual(await comebackService.run(NOW), { checked: 0, created: 0, mailed: 0 });
});

test('mời quay lại: lượt trước ghi chuông xong thì lỗi, lượt sau gửi bù mail, không ghi thêm chuông', async () => {
  const unmailed = [mailRow('a', { match_level: 3 }), mailRow('b', { match_level: 3 })];
  const inserted = setupComeback({ inactive: [], unmailed });
  assert.deepEqual(await comebackService.run(NOW), { checked: 0, created: 0, mailed: 1 });
  assert.deepEqual([queued.length, queued[0].kind, inserted, mailedIds], [1, 'comeback', [], unmailed.map((row) => row.id)]);

  setupComeback({ inactive: [], unmailed, interest: 'bell' });
  assert.equal((await comebackService.run(NOW)).mailed, 0);
  assert.deepEqual([queued, mailedIds], [[], []]);
});

test('mời quay lại lần hai (vắng 14 ngày): điểm tính tới lúc rời web, vẫn bỏ học bổng đã báo và chưa đủ 5 điểm thì không gửi', async () => {
  const lastSeen = new Date('2026-12-01T03:00:00Z');
  const setupAway = (views) => {
    const inserted = setupComeback({ inactive: [{ id: U1, last_seen: lastSeen }], notified: ['jp1', 'jp2', 'jp3'] });
    forYouModelRef.current.findViewsSince = async (userId, sinceDay) => {
      assert.equal(sinceDay, '2026-11-02');
      return Array.from({ length: views }, () => ({ viewed_on: '2026-12-01', scholarships: JAPAN }));
    };
    return inserted;
  };

  const inserted = setupAway(5);
  assert.equal((await comebackService.run(NOW)).mailed, 1);
  assert.deepEqual(inserted.map((row) => row.scholarship_id), ['jp4']);

  setupAway(4);
  assert.equal((await comebackService.run(NOW)).created, 0);
});

test('luật thói quen: chưa đủ 5 mục thì cần khớp quá nửa số mục đang có', () => {
  const allGroups = { country: ['japan'], condition: ['master'], coverage: ['full'], school: ['tokyo'] };
  const matchWith = (known, scholarship) => {
    const groups = Object.fromEntries(Object.entries(allGroups).map(([key, [value]]) => [key, new Map(known.includes(key) ? [[value, 8]] : [])]));
    const context = { profile: { cv_fields: [], cv_skills: [] }, hasCv: false, interests: { groups, fields: new Map() } };
    return comebackMatchService.match(context, scholarship).passed;
  };
  const kyoto = { ...JAPAN, university: 'Kyoto' };

  // Chỉ tìm "Nhật thạc sĩ": 2 mục, phải khớp cả 2
  assert.equal(matchWith(['country', 'condition'], kyoto), true);
  assert.equal(matchWith(['country', 'condition'], { ...kyoto, degree: 'PhD' }), false);
  // 3 mục cần 2, 4 mục vẫn cần 3, không có mục nào thì không bao giờ đạt
  assert.equal(matchWith(['country', 'condition', 'school'], kyoto), true);
  assert.equal(matchWith(Object.keys(allGroups), kyoto), true);
  assert.equal(matchWith(Object.keys(allGroups), { ...kyoto, coverage: 'partial' }), false);
  assert.equal(matchWith([], kyoto), false);
});

test('mời quay lại: không gửi khi ít hành vi / đã tắt / đã báo hết / "Không quan tâm" kéo điểm xuống, và nói rõ lý do', async () => {
  const dismissed = Array.from({ length: 5 }, () => ({ dismissed_at: NOW.toISOString(), scholarships: JAPAN }));
  const cases = [
    [{ views: 4 }, 'few_points'],
    [{ interest: 'off' }, 'channel_off'],
    [{ notified: ['jp1', 'jp2', 'jp3', 'jp4', 'de1'] }, 'no_match'],
    [{ dismissed }, 'no_match'],
  ];
  for (const [options, skipped] of cases) {
    const inserted = setupComeback(options);
    const result = await comebackService.runForUser(U1, NOW);
    assert.deepEqual([result.created, result.mailed, result.skipped], [0, 0, skipped]);
    assert.equal((await comebackService.run(NOW)).created, 0);
    assert.deepEqual([inserted, queued], [[], []]);
  }

  // Vừa chạm mốc 5 điểm thì gửi
  setupComeback({ views: 5 });
  assert.equal((await comebackService.run(NOW)).mailed, 1);
});

// ---------------------------------------------------------------------------
// Dọn dữ liệu cũ mỗi đêm
// ---------------------------------------------------------------------------

test('cleanup: mail và thông báo giữ 90 ngày, tài khoản bỏ dở sau 30 ngày thì tắt, trả số dòng', async () => {
  const cutoffs = {};
  cleanupModelRef.current = {
    deleteFinishedMails: async before => { cutoffs.mails = before; return 4; },
    deleteClosedNotifications: async before => { cutoffs.notifications = before; return 3; },
    disableAbandonedUsers: async before => { cutoffs.users = before; return 2; },
  };

  assert.equal(await cleanupService.removeOldMails(NOW), 4);
  assert.equal(await cleanupService.removeOldNotifications(NOW), 3);
  assert.equal(await cleanupService.disableAbandonedUsers(NOW), 2);
  assert.deepEqual(cutoffs, {
    mails: '2026-09-16T03:00:00.000Z',
    notifications: '2026-09-16T03:00:00.000Z',
    users: '2026-11-15T03:00:00.000Z',
  });
});

test('cleanup: DB lỗi thì ném lỗi ra cho job, không báo đã xóa 0', async () => {
  const fail = async () => { throw new Error('db down'); };
  cleanupModelRef.current = { deleteFinishedMails: fail, deleteClosedNotifications: fail, disableAbandonedUsers: fail };

  await assert.rejects(cleanupService.removeOldMails(NOW), /db down/);
  await assert.rejects(cleanupService.removeOldNotifications(NOW), /db down/);
  await assert.rejects(cleanupService.disableAbandonedUsers(NOW), /db down/);
});
