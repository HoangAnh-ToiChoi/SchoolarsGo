import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { SIMULATION_CANDIDATE_LIMIT } from '~/constants/notificationSimulation.js';

// Mô phỏng ở trang admin (services/notification/simulation.service.js): chạy code thật cho đúng người bấm, chỉ đổi "thời điểm"
// hoặc coi học bổng đang mở là "vừa thêm"; không bốc ngẫu nhiên, không tự lưu học bổng hộ, không đánh dấu học bổng đã xét.
const notificationModelRef = mockService(srcUrl('models/notification/notification.model.js'));
const matchModelRef = mockService(srcUrl('models/notification/match.model.js'));
const alertModelRef = mockService(srcUrl('models/alert/alert.model.js'));
const mailRef = mockService(srcUrl('services/notification/mail.service.js'));
const reminderRef = mockService(srcUrl('services/notification/deadlineReminder.service.js'));
const newScholarshipRef = mockService(srcUrl('services/notification/newScholarship.service.js'));
const filterMatchRef = mockService(srcUrl('services/notification/filterMatch.service.js'));
const comebackRef = mockService(srcUrl('services/notification/comeback.service.js'));
const preferenceRef = mockService(srcUrl('services/notification/preference.service.js'));
const rankClientRef = mockService(srcUrl('services/recommend/rankClient.js'));

const { default: simulationService } = await import('~/services/notification/simulation.service.js');

const NOW = new Date('2026-12-15T03:00:00Z');
const U1 = '11111111-1111-4111-8111-111111111111';

let calls;
let notified;
let alerts;
let preferences;
beforeEach(() => {
  calls = [];
  alerts = [{ id: 'A' }];
  preferences = { deadline: 'instant', filter: 'instant', profile: 'instant', interest: 'instant', ai_consent: true };
  notified = { filter: 1, profile: 1, mailed: 1, cut: 0, aiFailed: false };
  preferenceRef.current = { getForUser: async () => preferences };
  filterMatchRef.current = { find: async () => [] };
  alertModelRef.current = { findEnabled: async () => alerts };
  rankClientRef.current = { isEnabled: () => true };
  mailRef.current = { sendQueued: async () => { throw new Error('mô phỏng không được gửi hàng đợi của người khác'); } };
  newScholarshipRef.current = {
    async notify(scholarships, now, options) {
      calls.push({ ids: scholarships.map((s) => s.id), options });
      return notified;
    },
  };
  reminderRef.current = {
    async run(options) {
      calls.push(options);
      return { created: 1, mailed: 1 };
    },
  };
  // Không có markChecked: gọi tới là test hỏng
  matchModelRef.current = { findOpen: async () => [{ id: 's0' }, { id: 's1' }] };
  notificationModelRef.current = { findNotifiedScholarshipIds: async () => ['s0'] };
});

test('Chủ nhật: chỉ đưa học bổng chưa từng báo cho người này, tối đa SIMULATION_CANDIDATE_LIMIT, chạy luồng thật cho đúng người', async () => {
  matchModelRef.current.findOpen = async () => Array.from({ length: SIMULATION_CANDIDATE_LIMIT + 10 }, (_, i) => ({ id: `s${i}` }));
  const result = await simulationService.sunday(U1, NOW);

  assert.equal(result.candidates, SIMULATION_CANDIDATE_LIMIT);
  assert.equal(calls[0].ids.includes('s0'), false, 'học bổng đã báo không đưa lại');
  assert.deepEqual(calls[0].options, { userId: U1, simulate: true });
  assert.deepEqual([result.filter, result.profile, result.mailed, result.filterSkipped, result.profileSkipped], [1, 1, 1, null, null]);
});

test('Chủ nhật: đã báo hết học bổng đang mở thì báo rỗng, không chạy luồng', async () => {
  matchModelRef.current.findOpen = async () => [{ id: 's0' }];
  assert.deepEqual(await simulationService.sunday(U1, NOW), { candidates: 0, skipped: 'no_new' });
  assert.equal(calls.length, 0);
});

test('hết cái mới: gửi lại mail của học bổng đã báo (khóa chống trùng khác), không ghi thêm thông báo', async () => {
  const queued = [];
  mailRef.current = { queue: async (kind, rows, now, options) => { queued.push({ kind, rows, options }); return 1; } };
  matchModelRef.current.findOpen = async () => [{ id: 's0' }];
  filterMatchRef.current = { find: async () => [{ scholarship_id: 's0', alert_filters: { country: 'Germany' } }] };
  notificationModelRef.current.findMailRows = async () => [{ id: 'n0', scholarship_id: 's0', match_level: 3, alert_filters: null }];
  assert.deepEqual(await simulationService.sunday(U1, NOW), { candidates: 0, mailed: 1, resent: 1, skipped: null });
  assert.deepEqual([queued[0].rows[0].match_level, queued[0].rows[0].alert_filters], [1, { country: 'Germany' }]);

  const due = { scholarship_id: 's0', deadline: '2026-12-20' };
  setupDue([due], [], [{ scholarship_id: 's0', deadline_day: '2026-12-20' }]);
  notificationModelRef.current.findMailRows = async () => [1, 7].map((milestone) => ({ id: milestone, milestone, deadline_day: '2026-12-20' }));
  const result = await simulationService.deadline(U1, NOW);
  assert.deepEqual([result.mailed, result.resent, result.skipped], [1, 1, null]);
  assert.deepEqual(queued.map(({ kind, options }) => [kind, Boolean(options.resendKey)]), [['new_match', true], ['deadline', true]]);
  assert.equal(calls.length, 0);
});

test('Chủ nhật: mức nào không tạo được gì thì nói rõ vì sao', async () => {
  notified = { filter: 0, profile: 0, mailed: 0, cut: 0, aiFailed: false };
  const why = async () => {
    const { filterSkipped, profileSkipped } = await simulationService.sunday(U1, NOW);
    return [filterSkipped, profileSkipped];
  };
  assert.deepEqual(await why(), ['no_match', 'no_match']);

  notified = { ...notified, cut: 3 };
  assert.deepEqual(await why(), ['budget', 'budget']);

  notified = { ...notified, cut: 0, aiFailed: true };
  alerts = [];
  assert.deepEqual(await why(), ['no_alert', 'ai_error']);

  rankClientRef.current.isEnabled = () => false;
  assert.deepEqual(await why(), ['no_alert', 'ai_off']);

  preferences = { ...preferences, filter: 'off', ai_consent: false };
  assert.deepEqual(await why(), ['channel_off', 'no_consent']);

  preferences = { ...preferences, profile: 'off' };
  assert.deepEqual(await why(), ['channel_off', 'channel_off']);
});

const setupDue = (saved, applications, mailed = []) => {
  notificationModelRef.current = {
    findSavedDueBetween: async () => saved,
    findApplicationsDueBetween: async () => applications,
    findMailedDeadlines: async () => mailed,
    findMailRows: async () => [],
  };
};

test('nhắc hạn: lấy học bổng đã lưu / đơn nháp có hạn gần nhất, tua tới 1 ngày trước hạn, chỉ nhắc học bổng đó', async () => {
  setupDue(
    [{ scholarship_id: 'xa', deadline: '2027-03-01' }, { scholarship_id: 'da-nop', deadline: '2026-12-20' }],
    [
      { scholarship_id: 'da-nop', deadline: '2026-12-20', status: 'submitted' },
      { scholarship_id: 'nhap', deadline: '2027-01-10', status: 'draft' },
    ]
  );
  const result = await simulationService.deadline(U1, NOW);

  assert.equal(calls[0].scholarshipId, 'nhap', 'đơn đã nộp không nhắc dù vẫn còn lưu');
  assert.equal(calls[0].userId, U1);
  assert.equal(result.simulatedDay, '2027-01-09');
  assert.equal(result.visibleInBell, false, 'hạn thật còn xa nên chuông chưa hiện');
  assert.equal(result.skipped, null);
});

test('nhắc hạn: học bổng gần nhất đã gửi mail nhắc thì lấy cái kế tiếp; đã nhắc hết → already', async () => {
  const saved = [{ scholarship_id: 'gan', deadline: '2026-12-20' }, { scholarship_id: 'ke', deadline: '2026-12-31' }];
  const mailed = [{ scholarship_id: 'gan', deadline_day: '2026-12-20' }];
  setupDue(saved, [], mailed);
  await simulationService.deadline(U1, NOW);
  assert.equal(calls[0].scholarshipId, 'ke');

  setupDue(saved, [], [...mailed, { scholarship_id: 'ke', deadline_day: '2026-12-31' }]);
  mailRef.current = { queue: async () => 0 };
  assert.equal((await simulationService.deadline(U1, NOW)).skipped, 'already');
  assert.equal(calls.length, 1, 'đã nhắc hết thì không chạy luồng');
});

test('nhắc hạn: chưa lưu gì → no_saved; đã nhắc rồi → already; tắt loại này → channel_off', async () => {
  setupDue([], []);
  assert.deepEqual(await simulationService.deadline(U1, NOW), { created: 0, mailed: 0, skipped: 'no_saved' });
  assert.equal(calls.length, 0);

  setupDue([{ scholarship_id: 's1', deadline: '2026-12-20' }], []);
  reminderRef.current.run = async () => ({ created: 0, mailed: 0 });
  assert.equal((await simulationService.deadline(U1, NOW)).skipped, 'already');
  preferences = { ...preferences, deadline: 'off' };
  assert.equal((await simulationService.deadline(U1, NOW)).skipped, 'channel_off');
});

test('mời quay lại: chạy đúng luồng thật cho một người', async () => {
  comebackRef.current = { runForUser: async (userId) => ({ created: 0, mailed: 0, skipped: 'few_points', userId }) };
  assert.equal((await simulationService.comeback(U1, NOW)).userId, U1);
});
