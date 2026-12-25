import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Service gọi model đã import nên giả lập cả hai model trước khi nạp service
const scholarshipModelRef = mockService(srcUrl('models/scholarship/scholarship.model.js'));
const profileModelRef = mockService(srcUrl('models/profile/profile.model.js'));
const { default: eligibilityService } = await import('~/services/eligibility/eligibility.service.js');

const TODAY = '2026-12-01';

const PROFILE = {
  gpa: 3.4, english_level: null, certificates: [{ type: 'IELTS', score: 7 }],
  target_degree: 'Master', nationality: 'vn', birth_year: 2000,
};

const SCHOLARSHIP = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', degree: 'Master', degree_source: 'title',
  min_gpa: 3, min_ielts: 6.5, eligible_nationalities: ['VN', 'LA'], max_age: 35,
};

function checkOf(profile, scholarship, criterion) {
  const result = eligibilityService.evaluate(profile, scholarship, TODAY);
  return result.checks.find(check => check.criterion === criterion);
}

test('evaluate: hồ sơ đạt đủ 5 tiêu chí thì eligible, đúng thứ tự và chữ need / have', () => {
  const result = eligibilityService.evaluate(PROFILE, SCHOLARSHIP, TODAY);
  assert.equal(result.overall, 'eligible');
  assert.deepEqual(result.checks, [
    { criterion: 'degree', status: 'pass', need: 'Thạc sĩ', have: 'Thạc sĩ' },
    { criterion: 'gpa', status: 'pass', need: '3.0/4', have: '3.4/4' },
    { criterion: 'ielts', status: 'pass', need: '6.5', have: '7.0' },
    { criterion: 'nationality', status: 'pass', need: 'VN, LA', have: 'VN' },
    { criterion: 'maxAge', status: 'pass', need: 'tối đa 35 tuổi', have: 'sinh năm 2000' },
  ]);
});

test('degree: pass / fail (nguồn tin cậy) / unknown (nguồn chưa tin, học bổng hoặc hồ sơ thiếu)', () => {
  assert.deepEqual(checkOf(PROFILE, { ...SCHOLARSHIP, degree: 'Any', degree_source: 'admin' }, 'degree'),
    { criterion: 'degree', status: 'pass', need: 'Mọi bậc học', have: 'Thạc sĩ' });
  assert.equal(checkOf({ ...PROFILE, target_degree: 'Any' }, SCHOLARSHIP, 'degree').status, 'pass');

  const fail = checkOf(PROFILE, { ...SCHOLARSHIP, degree: 'PhD' }, 'degree');
  assert.deepEqual(fail, { criterion: 'degree', status: 'fail', need: 'Tiến sĩ', have: 'Thạc sĩ' });

  const untrusted = checkOf(PROFILE, { ...SCHOLARSHIP, degree: 'PhD', degree_source: 'body' }, 'degree');
  assert.deepEqual(untrusted, { criterion: 'degree', status: 'unknown', need: 'Tiến sĩ (chưa chắc, xem bài gốc)', have: 'Thạc sĩ' });
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, degree: 'PhD', degree_source: null }, 'degree').status, 'unknown');
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, degree: null }, 'degree').status, 'unknown');
  assert.deepEqual(checkOf({ ...PROFILE, target_degree: null }, SCHOLARSHIP, 'degree'),
    { criterion: 'degree', status: 'unknown', need: 'Thạc sĩ', have: null });
});

test('degree: học bổng "mọi bậc học" từ nguồn chưa tin chỉ là unknown, kèm need / have rõ ràng', () => {
  assert.deepEqual(checkOf(PROFILE, { ...SCHOLARSHIP, degree: 'Any', degree_source: 'body' }, 'degree'),
    { criterion: 'degree', status: 'unknown', need: 'Mọi bậc học (chưa chắc, xem bài gốc)', have: 'Thạc sĩ' });
  assert.equal(checkOf({}, { ...SCHOLARSHIP, degree: 'Any', degree_source: null }, 'degree').status, 'unknown');
});

test('ielts: TOEFL ≤ 6 (có thể thang mới) và biến thể không quy đổi được thì không tính', () => {
  const profile = { ...PROFILE, certificates: [{ type: 'TOEFL', score: 5 }, { type: 'TOEIC Speaking', score: 190 }] };
  assert.deepEqual(checkOf(profile, SCHOLARSHIP, 'ielts'), { criterion: 'ielts', status: 'unknown', need: '6.5', have: null });
});

test('gpa: pass / fail / unknown; min_gpa 0 hoặc chuỗi số từ pg vẫn đúng', () => {
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, min_gpa: '3.40' }, 'gpa').status, 'pass');
  assert.deepEqual(checkOf(PROFILE, { ...SCHOLARSHIP, min_gpa: 3.5 }, 'gpa'),
    { criterion: 'gpa', status: 'fail', need: '3.5/4', have: '3.4/4' });
  assert.deepEqual(checkOf(PROFILE, { ...SCHOLARSHIP, min_gpa: 0 }, 'gpa'),
    { criterion: 'gpa', status: 'unknown', need: null, have: '3.4/4' });
  assert.deepEqual(checkOf({ ...PROFILE, gpa: null }, SCHOLARSHIP, 'gpa'),
    { criterion: 'gpa', status: 'unknown', need: '3.0/4', have: null });
  assert.equal(checkOf({ ...PROFILE, gpa: 3.25 }, { ...SCHOLARSHIP, min_gpa: 3.25 }, 'gpa').have, '3.25/4');
});

test('ielts: lấy điểm cao nhất từ chứng chỉ (có quy đổi) và english_level', () => {
  const toefl = { ...PROFILE, certificates: [{ type: 'TOEFL iBT', score: 100 }, { type: 'CEFR', level: 'B2' }] };
  assert.deepEqual(checkOf(toefl, SCHOLARSHIP, 'ielts'),
    { criterion: 'ielts', status: 'pass', need: '6.5', have: '7.0 (quy đổi từ TOEFL iBT 100)' });

  const textOnly = { ...PROFILE, certificates: [], english_level: 'IELTS 6.0' };
  assert.deepEqual(checkOf(textOnly, SCHOLARSHIP, 'ielts'),
    { criterion: 'ielts', status: 'fail', need: '6.5', have: '6.0' });

  const both = { ...PROFILE, certificates: [{ type: 'IELTS', score: 6 }], english_level: 'IELTS 7.5' };
  assert.equal(checkOf(both, SCHOLARSHIP, 'ielts').have, '7.5');
});

test('ielts: unknown khi học bổng không ghi hoặc hồ sơ không có điểm quy đổi được', () => {
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, min_ielts: null }, 'ielts').status, 'unknown');
  const noScore = { ...PROFILE, certificates: [{ type: 'CEFR', level: 'C1' }], english_level: 'Khá' };
  assert.deepEqual(checkOf(noScore, SCHOLARSHIP, 'ielts'),
    { criterion: 'ielts', status: 'unknown', need: '6.5', have: null });
  assert.equal(checkOf({ ...PROFILE, certificates: null }, SCHOLARSHIP, 'ielts').status, 'unknown');
});

test('nationality: pass / fail / unknown, không phân biệt hoa thường', () => {
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, eligible_nationalities: ['vn'] }, 'nationality').status, 'pass');
  assert.deepEqual(checkOf(PROFILE, { ...SCHOLARSHIP, eligible_nationalities: ['JP', 'KR'] }, 'nationality'),
    { criterion: 'nationality', status: 'fail', need: 'JP, KR', have: 'VN' });
  assert.deepEqual(checkOf(PROFILE, { ...SCHOLARSHIP, eligible_nationalities: null }, 'nationality'),
    { criterion: 'nationality', status: 'unknown', need: null, have: 'VN' });
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, eligible_nationalities: [] }, 'nationality').status, 'unknown');
  assert.equal(checkOf({ ...PROFILE, nationality: null }, SCHOLARSHIP, 'nationality').status, 'unknown');
});

test('maxAge: chỉ có năm sinh nên sát tuổi là unknown, chắc chắn quá tuổi mới fail', () => {
  // Sinh 2000, năm 2026: 25 hoặc 26 tuổi tùy đã qua sinh nhật chưa
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, max_age: 26 }, 'maxAge').status, 'pass');
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, max_age: 25 }, 'maxAge').status, 'unknown');
  assert.deepEqual(checkOf(PROFILE, { ...SCHOLARSHIP, max_age: 24 }, 'maxAge'),
    { criterion: 'maxAge', status: 'fail', need: 'tối đa 24 tuổi', have: 'sinh năm 2000' });
  assert.equal(checkOf(PROFILE, { ...SCHOLARSHIP, max_age: null }, 'maxAge').status, 'unknown');
  assert.deepEqual(checkOf({ ...PROFILE, birth_year: null }, SCHOLARSHIP, 'maxAge'),
    { criterion: 'maxAge', status: 'unknown', need: 'tối đa 35 tuổi', have: null });
});

test('overall: có fail thì ineligible kể cả còn unknown; không fail mà có unknown thì unknown', () => {
  const failAndUnknown = { ...SCHOLARSHIP, min_gpa: 3.9, max_age: null };
  assert.equal(eligibilityService.evaluate(PROFILE, failAndUnknown, TODAY).overall, 'ineligible');
  const onlyUnknown = { ...SCHOLARSHIP, eligible_nationalities: null };
  assert.equal(eligibilityService.evaluate(PROFILE, onlyUnknown, TODAY).overall, 'unknown');
});

test('evaluate: hồ sơ rỗng thì mọi tiêu chí unknown, have null', () => {
  const result = eligibilityService.evaluate({}, SCHOLARSHIP, TODAY);
  assert.equal(result.overall, 'unknown');
  assert.ok(result.checks.every(check => check.status === 'unknown' && check.have === null));
});

test('checkScholarship: đọc hai model song song theo đúng id, xét theo hôm nay giờ VN', async () => {
  const calls = [];
  scholarshipModelRef.current = {
    findEligibilityById: async (id) => {
      calls.push(['scholarship', id]);
      return SCHOLARSHIP;
    },
  };
  profileModelRef.current = {
    findEligibilityByUserId: async (userId) => {
      calls.push(['profile', userId]);
      return PROFILE;
    },
  };
  const result = await eligibilityService.checkScholarship('user-1', SCHOLARSHIP.id);
  assert.deepEqual(calls, [['scholarship', SCHOLARSHIP.id], ['profile', 'user-1']]);
  assert.equal(result.overall, 'eligible');
  assert.equal(result.checks.length, 5);
});

test('checkScholarship: chưa có hồ sơ thì xét như hồ sơ rỗng, không lỗi', async () => {
  scholarshipModelRef.current = { findEligibilityById: async () => SCHOLARSHIP };
  profileModelRef.current = { findEligibilityByUserId: async () => null };
  const result = await eligibilityService.checkScholarship('user-1', SCHOLARSHIP.id);
  assert.equal(result.overall, 'unknown');
});

test('checkScholarship: không có học bổng (hoặc đã tắt / hết hạn) thì 404 SCHOLARSHIP_NOT_FOUND', async () => {
  scholarshipModelRef.current = { findEligibilityById: async () => null };
  profileModelRef.current = { findEligibilityByUserId: async () => PROFILE };
  await assert.rejects(
    eligibilityService.checkScholarship('user-1', SCHOLARSHIP.id),
    error => error.statusCode === 404 && error.code === 'SCHOLARSHIP_NOT_FOUND',
  );
});
