import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Model giả lập trước khi nạp service; forYouScore, eligibility, recommendMatch là hàm thuần nên dùng thật
const forYouModelRef = mockService(srcUrl('models/forYou/forYou.model.js'));
const scholarshipModelRef = mockService(srcUrl('models/scholarship/scholarship.model.js'));
const interactionModelRef = mockService(srcUrl('models/interaction/interaction.model.js'));
const { default: forYouScoreService } = await import('~/services/forYou/forYouScore.service.js');
const { default: forYouService } = await import('~/services/forYou/forYou.service.js');
const { default: interactionService } = await import('~/services/interaction/interaction.service.js');
const { default: errorHandleController } = await import('~/controllers/errorHandle.controller.js');
const { addDays, vnToday } = await import('~/utils/deadline.js');

const JAPAN_CS = {
  id: 'jp', title: 'MEXT Scholarship', provider: 'MEXT', university: 'University of Tokyo', country: 'Japan',
  coverage: 'Full', degree: 'Master', field_of_study: 'Computer Science', summary: 'machine learning python research',
};
const GERMANY_MBA = {
  id: 'de', title: 'DAAD MBA', provider: 'DAAD', university: null, country: 'Germany',
  coverage: 'Partial', degree: 'Master', field_of_study: 'Business Administration', summary: 'management',
};
const HIGH_GPA = { ...JAPAN_CS, id: 'strict', min_gpa: 3.8 };
const SAVED_ALREADY = { ...JAPAN_CS, id: 'saved' };

const CV_PROFILE = {
  gpa: 3.0, english_level: null, certificates: [], target_degree: 'Master', nationality: null, birth_year: null,
  target_country: null, target_major: null,
  cv_fields: ['Computer Science', 'Data Science'], cv_skills: ['Python', 'Machine Learning'], cv_updated_at: '2026-12-20T00:00:00Z',
};

const failsWith = (status, code) => error => {
  const resolved = errorHandleController.resolve(error);
  return resolved.statusCode === status && resolved.errorCode === code;
};

const toCard = scholarship => ({ id: scholarship.id, slug: `slug-${scholarship.id}`, title: scholarship.title, country: scholarship.country });

// Model giả: ghi lại tham số gọi, trả dữ liệu cố định cho từng test
const fakeForYouModel = ({ profile = CV_PROFILE, views = [], searches = [], saved = [], applications = [], taken = [], candidates = [] } = {}) => {
  const calls = {};
  forYouModelRef.current = {
    findProfile: async userId => { calls.profileUser = userId; return profile; },
    findViewsSince: async (userId, sinceDay) => { calls.sinceDay = sinceDay; return views; },
    findSearchesSince: async (userId, sinceDay) => { calls.searchSinceDay = sinceDay; return searches; },
    findSavedSince: async (userId, sinceIso) => { calls.sinceIso = sinceIso; return saved; },
    findApplicationsSince: async () => applications,
    findDismissedSince: async () => [],
    findTakenScholarshipIds: async () => taken,
    findCandidates: async (filters, limit) => { calls.filters = filters; calls.poolLimit = limit; return candidates; },
  };
  return calls;
};

const fakeCards = (scholarships) => {
  scholarshipModelRef.current = { findCardsByIds: async ids => scholarships.filter(item => ids.includes(item.id)).map(toCard) };
};

const interestsOf = (signals) => {
  const interests = forYouScoreService.buildInterests(signals);
  return { interests, weights: forYouScoreService.groupWeights(interests), clickShare: forYouScoreService.clickShare(interests) };
};

test('forYouScore: chưa click thì click chiếm 0%, tăng dần và dừng ở 60% khi đủ 10 điểm', () => {
  const view = { points: 1, scholarship: GERMANY_MBA };
  assert.equal(interestsOf([]).clickShare, 0);
  assert.equal(interestsOf(Array(5).fill(view)).clickShare, 0.3);
  assert.equal(interestsOf(Array(40).fill(view)).clickShare, 0.6);
});

test('forYouScore: trọng số nhóm cộng bằng 1, click dồn vào một nước thì nhóm nước nặng hơn mặc định', () => {
  const { weights } = interestsOf([
    { points: 1, scholarship: GERMANY_MBA },
    { points: 1, scholarship: { ...GERMANY_MBA, coverage: 'Full', provider: 'Other' } },
  ]);
  const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.ok(weights.country > weights.coverage);
});

test('forYouScore: có CV thì học bổng đúng lĩnh vực đứng trên, bấm nhiều học bổng Đức thì Đức vượt lên', () => {
  const noClick = { profile: CV_PROFILE, hasCv: true, ...interestsOf([]) };
  const japan = forYouScoreService.score(noClick, JAPAN_CS);
  assert.ok(japan.score > forYouScoreService.score(noClick, GERMANY_MBA).score);
  assert.equal(japan.reason, 'Hợp lĩnh vực Computer Science trong CV của bạn');

  const manyClicks = { profile: CV_PROFILE, hasCv: true, ...interestsOf(Array(12).fill({ points: 1, scholarship: GERMANY_MBA })) };
  const germany = forYouScoreService.score(manyClicks, GERMANY_MBA);
  assert.ok(germany.score > forYouScoreService.score(manyClicks, JAPAN_CS).score);
  assert.equal(germany.reason, 'Vì bạn quan tâm học bổng ở Germany');
});

test('forYouScore: hành động trỏ tới học bổng đã xóa (scholarship null) bị bỏ qua; hồ sơ trống, chưa click thì điểm 0', () => {
  const { interests } = interestsOf([{ points: 5, scholarship: null }]);
  assert.equal(interests.totalPoints, 0);

  const empty = { profile: { cv_fields: [], cv_skills: [] }, hasCv: false, ...interestsOf([]) };
  assert.deepEqual(forYouScoreService.score(empty, JAPAN_CS), { score: 0, reason: null });
});

test('forYou: xếp học bổng hợp CV lên đầu, loại học bổng trượt GPA và đã lưu, ghép thẻ đúng thứ tự', async () => {
  const calls = fakeForYouModel({ taken: ['saved'], candidates: [GERMANY_MBA, HIGH_GPA, SAVED_ALREADY, JAPAN_CS] });
  fakeCards([JAPAN_CS, GERMANY_MBA, HIGH_GPA, SAVED_ALREADY]);

  const { items, meta } = await forYouService.getForYou('user-1', { limit: 10, country: 'Japan' });

  // Đức vẫn vào (đúng bậc Master muốn học) nhưng đứng sau; 'strict' (GPA 3.8 > 3.0) và 'saved' bị loại
  assert.deepEqual(items.map(item => item.id), ['jp', 'de']);
  assert.ok(items[0].score > items[1].score);
  assert.equal(items[0].is_saved, false);
  assert.equal(items[0].reason, 'Hợp lĩnh vực Computer Science trong CV của bạn');
  assert.deepEqual(meta, { has_cv: true, total: 2 });
  // Bộ lọc chuyển nguyên xuống model, không lẫn limit; cửa sổ 30 ngày tính cả hôm nay
  assert.deepEqual(calls.filters, { country: 'Japan' });
  assert.equal(calls.sinceDay, addDays(vnToday(), -29));
  assert.equal(calls.sinceIso, `${calls.sinceDay}T00:00:00+07:00`);
});

test('forYou: tôn trọng limit, điểm bằng nhau giữ thứ tự gốc của DB', async () => {
  const twins = ['a', 'b', 'c'].map(id => ({ ...JAPAN_CS, id }));
  fakeForYouModel({ candidates: twins });
  fakeCards(twins);

  const { items } = await forYouService.getForYou('user-1', { limit: 2 });
  assert.deepEqual(items.map(item => item.id), ['a', 'b']);
});

test('forYou: chưa có hồ sơ và chưa click thì trả rỗng, has_cv false (không lỗi)', async () => {
  fakeForYouModel({ profile: null, candidates: [JAPAN_CS, GERMANY_MBA] });
  fakeCards([JAPAN_CS, GERMANY_MBA]);

  const result = await forYouService.getForYou('user-1', { limit: 10 });
  assert.deepEqual(result, { items: [], meta: { has_cv: false, total: 0 } });
});

test('forYou: chỉ có click (không CV) vẫn gợi ý theo nhóm hay xem; thẻ không còn mở lúc ghép thì bỏ', async () => {
  const views = Array(6).fill({ viewed_on: vnToday(), scholarships: GERMANY_MBA });
  const otherGermany = { ...GERMANY_MBA, id: 'de2' };
  fakeForYouModel({ profile: { ...CV_PROFILE, cv_fields: [], cv_skills: [], cv_updated_at: null }, views, candidates: [GERMANY_MBA, otherGermany] });
  fakeCards([otherGermany]);

  const { items, meta } = await forYouService.getForYou('user-1', { limit: 10 });
  assert.deepEqual(items.map(item => item.id), ['de2']);
  assert.equal(meta.has_cv, false);
  assert.equal(items[0].reason, 'Vì bạn quan tâm học bổng ở Germany');
});

test('forYouScore: chưa có CV lẫn mục tiêu khai tay thì có click là click chiếm hết điểm', () => {
  const { interests } = interestsOf([{ points: 1, scholarship: JAPAN_CS }]);
  assert.equal(forYouScoreService.clickShare(interests, false), 1);
  assert.equal(forYouScoreService.clickShare(forYouScoreService.buildInterests([]), false), 0);
  assert.equal(forYouScoreService.clickShare(interests, true), 0.06);
});

test('forYou: hồ sơ trống, tìm "Nhật" 2 lần + xem 1 học bổng Đức thì học bổng Nhật đứng trên học bổng Đức khác', async () => {
  const japanPartial = { ...JAPAN_CS, id: 'jp2', coverage: 'Partial' };
  const otherGermany = { ...GERMANY_MBA, id: 'de2', provider: 'Other' };
  const searches = [
    { searched_on: vnToday(), countries: ['Japan'], degrees: [], coverages: [] },
    { searched_on: vnToday(), countries: ['Japan'], degrees: ['Master'], coverages: [] },
  ];
  const views = [{ viewed_on: vnToday(), scholarships: GERMANY_MBA }];
  const calls = fakeForYouModel({ profile: null, searches, views, candidates: [otherGermany, japanPartial] });
  fakeCards([otherGermany, japanPartial]);

  const { items } = await forYouService.getForYou('user-1', { limit: 10 });
  assert.deepEqual(items.map(item => item.id), ['jp2', 'de2']);
  assert.equal(items[0].reason, 'Vì bạn quan tâm học bổng ở Japan');
  assert.equal(calls.searchSinceDay, addDays(vnToday(), -29));
});

test('forYou: tìm nhiều nước một lúc thì chia đều điểm, không thổi phồng tổng điểm click', async () => {
  const korea = { ...JAPAN_CS, id: 'kr', country: 'South Korea' };
  fakeForYouModel({
    profile: CV_PROFILE,
    searches: [{ searched_on: vnToday(), countries: ['Japan', 'South Korea'], degrees: [], coverages: [] }],
    candidates: [JAPAN_CS, korea],
  });
  fakeCards([JAPAN_CS, korea]);

  const { items } = await forYouService.getForYou('user-1', { limit: 10 });
  assert.deepEqual(new Set(items.map(item => item.id)), new Set(['jp', 'kr']));
});

test('interaction.recordSearch: chỉ lưu giá trị chuẩn đã nhận ra theo ngày VN, khóa gộp trùng ổn định', async () => {
  const inserted = [];
  interactionModelRef.current = { insertSearch: async (...args) => { inserted.push(args); } };

  await interactionService.recordSearch('user-1', 'học bổng Nhật thạc sĩ');
  assert.deepEqual(inserted, [[
    'user-1',
    { term_key: 'Japan|Master|', countries: ['Japan'], degrees: ['Master'], coverages: [] },
    vnToday(),
  ]]);
});

test('interaction.recordSearch: từ khóa không có từ vựng nào ("Cambridge", "học bổng") thì không ghi', async () => {
  let wrote = false;
  interactionModelRef.current = { insertSearch: async () => { wrote = true; } };

  await interactionService.recordSearch('user-1', 'Cambridge');
  await interactionService.recordSearch('user-1', 'học bổng');
  assert.equal(wrote, false);
});

test('interaction.recordView: học bổng còn mở thì ghi lượt xem theo ngày VN', async () => {
  const inserted = [];
  scholarshipModelRef.current = { findEligibilityById: async id => ({ id }) };
  interactionModelRef.current = { insertView: async (...args) => { inserted.push(args); } };

  await interactionService.recordView('user-1', 'jp');
  assert.deepEqual(inserted, [['user-1', 'jp', vnToday()]]);
});

test('interaction.recordView: học bổng không còn mở / không tồn tại → 404, không ghi gì', async () => {
  let wrote = false;
  scholarshipModelRef.current = { findEligibilityById: async () => null };
  interactionModelRef.current = { insertView: async () => { wrote = true; } };

  await assert.rejects(interactionService.recordView('user-1', 'missing'), failsWith(404, 'SCHOLARSHIP_NOT_FOUND'));
  assert.equal(wrote, false);
});

test('interaction.removeOldViews: xóa lượt xem trước ngày đầu cửa sổ 30 ngày, trả số dòng đã xóa', async () => {
  let cutoff = null;
  interactionModelRef.current = {
    deleteViewsBefore: async day => { cutoff = day; return 7; },
    deleteSearchesBefore: async day => { assert.equal(day, cutoff); return 2; },
  };

  assert.equal(await interactionService.removeOldViews(), 9);
  assert.equal(cutoff, addDays(vnToday(), -29));
});
