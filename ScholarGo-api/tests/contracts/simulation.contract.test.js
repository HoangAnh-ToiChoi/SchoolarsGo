import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { SIMULATION_CANDIDATE_LIMIT } from '~/constants/notificationPipeline.js';

// Mô phỏng ở trang admin (spec 4.8): chạy code thật cho đúng người bấm, chỉ đổi "thời điểm" hoặc coi học bổng thật đang
// mở là "vừa thêm"; không bốc ngẫu nhiên, không tự lưu học bổng hộ.
const notificationModelRef = mockService(srcUrl('models/notification.model.js'));
const simulationModelRef = mockService(srcUrl('models/simulation.model.js'));
const outboxRef = mockService(srcUrl('services/emailOutbox.service.js'));
const notificationRef = mockService(srcUrl('services/notification.service.js'));
const pipelineRef = mockService(srcUrl('services/notificationPipeline.service.js'));
const digestRef = mockService(srcUrl('services/weeklyDigest.service.js'));

const { default: simulationService } = await import('~/services/simulation.service.js');

const NOW = new Date('2026-12-15T03:00:00Z');
const U1 = '11111111-1111-4111-8111-111111111111';

let calls;
beforeEach(() => {
  calls = [];
  outboxRef.current = { processBatch: async () => ({ claimed: 1, sent: 1, retried: 0, failed: 0, skipped: null }) };
  pipelineRef.current = {
    async runNewScholarships(scholarships, now, options) {
      calls.push({ ids: scholarships.map((s) => s.id), options });
      return { filter: 1, profile: 0, interest: 1, mailQueued: 1, budgetCut: 0 };
    },
  };
  notificationRef.current = {
    async generateDeadlineReminders(options) {
      calls.push(options);
      return 1;
    },
  };
});

test('học bổng mới: chỉ đưa học bổng thật chưa từng báo cho người này, tối đa SIMULATION_CANDIDATE_LIMIT, chạy luồng thật cho đúng người', async () => {
  const open = Array.from({ length: SIMULATION_CANDIDATE_LIMIT + 10 }, (_, i) => ({ id: `s${i}` }));
  simulationModelRef.current = { findOpenScholarships: async () => open };
  notificationModelRef.current = { findNotifiedScholarshipIds: async () => [{ scholarship_id: 's0' }] };

  const result = await simulationService.newScholarships(U1, NOW);

  assert.equal(result.candidates, SIMULATION_CANDIDATE_LIMIT);
  assert.equal(calls[0].ids.includes('s0'), false, 'học bổng đã báo không đưa lại');
  assert.deepEqual(calls[0].options, { userId: U1, simulate: true });
  assert.equal(result.sent, 1);
});

test('học bổng mới: đã báo hết học bổng đang mở thì báo rỗng, không chạy luồng', async () => {
  simulationModelRef.current = { findOpenScholarships: async () => [{ id: 's0' }] };
  notificationModelRef.current = { findNotifiedScholarshipIds: async () => [{ scholarship_id: 's0' }] };
  const result = await simulationService.newScholarships(U1, NOW);
  assert.deepEqual(result, { candidates: 0, skipped: 'no_new' });
  assert.equal(calls.length, 0);
});

test('tới hạn: lấy học bổng đã lưu / đơn nháp có hạn gần nhất, tua tới 1 ngày trước hạn, chỉ nhắc học bổng đó', async () => {
  notificationModelRef.current = {
    findSavedDueBetween: async () => [{ scholarship_id: 'xa', deadline: '2027-03-01' }],
    findApplicationsDueBetween: async () => [
      { scholarship_id: 'da-nop', deadline: '2026-12-20', status: 'submitted' },
      { scholarship_id: 'nhap', deadline: '2027-01-10', status: 'draft' },
    ],
  };
  const result = await simulationService.deadline(U1, NOW);

  assert.equal(result.scholarshipId, 'nhap', 'đơn đã nộp không nhắc');
  assert.equal(result.simulatedDay, '2027-01-09');
  assert.equal(calls[0].userId, U1);
  assert.equal(calls[0].deliver, true);
  assert.equal(calls[0].scholarshipId, 'nhap');
});

test('tới hạn: chưa lưu học bổng nào thì báo no_saved, không tự lưu hộ', async () => {
  notificationModelRef.current = { findSavedDueBetween: async () => [], findApplicationsDueBetween: async () => [] };
  const result = await simulationService.deadline(U1, NOW);
  assert.deepEqual(result, { reminders: 0, skipped: 'no_saved' });
  assert.equal(calls.length, 0);
});

test('mail tóm tắt: có nội dung thì xếp và gửi ngay; rỗng thì trả lý do, không gửi', async () => {
  digestRef.current = { sendPreview: async () => ({ queued: 1, skipped: null, filter: 1, profile: 0, interest: 1 }) };
  assert.equal((await simulationService.digest(U1, NOW)).sent, 1);

  let flushed = false;
  outboxRef.current.processBatch = async () => { flushed = true; return {}; };
  digestRef.current = { sendPreview: async () => ({ queued: 0, skipped: 'empty', filter: 0, profile: 0, interest: 0 }) };
  assert.equal((await simulationService.digest(U1, NOW)).skipped, 'empty');
  assert.equal(flushed, false);
});
