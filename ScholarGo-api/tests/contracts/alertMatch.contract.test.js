import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { ALERT_ID_CHUNK, ALERT_INSERT_CHUNK, ALERT_WEEKLY_LIMIT } from '~/constants/alert.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { NOTIFY_WEEKLY_BUDGET } from '~/constants/notificationPipeline.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';

// Giả lập ba model TRƯỚC khi nạp service
const alertRef = mockService(srcUrl('models/alert.model.js'));
const matchRef = mockService(srcUrl('models/alertMatch.model.js'));
const notificationRef = mockService(srcUrl('models/notification.model.js'));
// Mức 2, 3 và giao mail thuộc test riêng: ở đây tắt hẳn để chỉ xét mức 1 qua đúng luồng thật (notificationPipeline)
const profileRef = mockService(srcUrl('services/profileMatch.service.js'));
const interestRef = mockService(srcUrl('services/interestMatch.service.js'));
const deliveryRef = mockService(srcUrl('services/notificationDelivery.service.js'));
const preferenceRef = mockService(srcUrl('services/notificationPreference.service.js'));
const { default: notificationPipelineService } = await import('~/services/notificationPipeline.service.js');

// Lượt theo lịch của luồng thông báo, rút về số liệu mức 1 mà các test dưới đây kiểm
const alertMatchService = {
  async notifyNewScholarships({ now }) {
    const result = await notificationPipelineService.runScheduled({ now });
    return { checked: result.checked, notified: result.filter };
  },
};

const NOW = new Date('2026-11-10T03:00:00Z'); // thứ Ba 10:00 giờ VN; tuần bắt đầu thứ Hai 09/11 0h giờ VN
const LONG_AGO = '2020-01-01T00:00:00+00:00';

const makeScholarships = (count, createdAt = '2026-11-09T00:00:00') =>
  Array.from({ length: count }, (_, i) => ({ id: `s${i + 1}`, created_at: createdAt }));

const makeAlert = (id, userId, filters, enabledAt = LONG_AGO) => ({ id, user_id: userId, filters, enabled_at: enabledAt });

/**
 * Thế giới giả: DB thông báo có UNIQUE(user, type, học bổng, mốc) và học bổng giữ cờ "đã xét" như DB thật.
 * `matches(filters, id)` quyết định học bổng nào khớp bộ lọc nào.
 */
const setupWorld = ({ scholarships, alerts, matches = () => true, sent = [] }) => {
  const world = {
    notifications: [...sent],
    checked: new Set(),
    matchCalls: [],
    insertCalls: [],
    markCalls: [],
    sinceCalls: [],
    failInsertOnce: false,
    failMarkOnce: false,
  };
  alertRef.current = { findEnabled: async () => alerts };
  profileRef.current = { collect: async () => [] };
  interestRef.current = { collect: async () => [] };
  deliveryRef.current = { dispatch: async () => ({ instant: 0 }) };
  preferenceRef.current = { dropMuted: async (rows) => rows };
  matchRef.current = {
    findUncheckedByRank: async () => scholarships.filter((s) => !world.checked.has(s.id)),
    findMatchingIds: async (filters, ids) => {
      world.matchCalls.push({ filters, ids });
      return ids.filter((id) => matches(filters, id));
    },
    findUsedQuotaSince: async (since) => {
      world.sinceCalls.push(since);
      const from = Date.parse(since);
      // Dòng không ghi created_at coi như vừa tạo
      const recent = world.notifications.filter((n) => !n.created_at || Date.parse(n.created_at) >= from);
      return recent.map((n) => ({ alert_filters: alerts.find((a) => a.id === n.alert_id)?.filters, ...n }));
    },
    findNotifiedPairs: async (ids) => world.notifications.filter((n) => ids.includes(n.scholarship_id)),
    markChecked: async (ids, at) => {
      world.markCalls.push({ ids, at });
      if (world.failMarkOnce) {
        world.failMarkOnce = false;
        throw new Error('mark failed');
      }
      ids.forEach((id) => world.checked.add(id));
    },
  };
  notificationRef.current = {
    insertIgnoreDuplicates: async (rows) => {
      world.insertCalls.push(rows);
      if (world.failInsertOnce) {
        world.failInsertOnce = false;
        throw new Error('insert failed');
      }
      const inserted = [];
      for (const row of rows) {
        const exists = world.notifications.some((n) => n.user_id === row.user_id && n.scholarship_id === row.scholarship_id);
        if (exists) continue;
        world.notifications.push(row);
        inserted.push(row);
      }
      return inserted;
    },
    // Ngân sách chung mỗi người mỗi tuần (mọi mức)
    findNewMatchUsersSince: async (since, userIds) => {
      const from = Date.parse(since);
      const recent = world.notifications.filter((n) => !n.created_at || Date.parse(n.created_at) >= from);
      return recent.filter((n) => userIds.includes(n.user_id)).map((n) => ({ user_id: n.user_id }));
    },
  };
  return world;
};

const insertedRows = (world) => world.insertCalls.flat();
const pairs = (rows) => rows.map((r) => `${r.alert_id}:${r.scholarship_id}`);

test('không có học bổng chưa xét thì không làm gì', async () => {
  const world = setupWorld({ scholarships: [], alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(result, { checked: 0, notified: 0 });
  assert.equal(world.markCalls.length, 0);
  assert.equal(world.insertCalls.length, 0);
});

test('học bổng khớp bộ lọc: ghi một thông báo new_match đúng người, đúng theo dõi, đúng học bổng', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(2),
    alerts: [makeAlert('A', 'u1', { country: 'Japan' })],
    matches: (_, id) => id === 's1',
  });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(result, { checked: 2, notified: 1 });
  assert.deepEqual(insertedRows(world), [
    {
      user_id: 'u1', type: NOTIFICATION_TYPE.NEW_MATCH, scholarship_id: 's1', alert_id: 'A', alert_filters: { country: 'Japan' },
      milestone: 0, match_level: MATCH_LEVEL.FILTER, match_reasons: null, match_score: null,
    },
  ]);
});

test('không có theo dõi nào vẫn đánh dấu mọi học bổng đã xét và không ghi thông báo', async () => {
  const world = setupWorld({ scholarships: makeScholarships(3), alerts: [] });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(result, { checked: 3, notified: 0 });
  assert.equal(world.insertCalls.length, 0);
  assert.deepEqual([...world.checked].sort(), ['s1', 's2', 's3']);
  assert.equal(world.markCalls[0].at, NOW.toISOString());
});

test('có theo dõi nhưng không khớp: không ghi thông báo, vẫn đánh dấu đã xét', async () => {
  const world = setupWorld({ scholarships: makeScholarships(2), alerts: [makeAlert('A', 'u1', { country: 'Japan' })], matches: () => false });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.equal(result.notified, 0);
  assert.equal(world.checked.size, 2);
});

test('mỗi người một thông báo cho mỗi học bổng: khớp nhiều theo dõi thì tính cho theo dõi tạo sớm nhất', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(1),
    alerts: [makeAlert('early', 'u1', { country: 'Japan' }), makeAlert('late', 'u1', { degree: 'Master' })],
  });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(pairs(insertedRows(world)), ['early:s1']);
});

test('hai người cùng theo dõi một bộ lọc đều nhận thông báo', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(1),
    alerts: [makeAlert('A', 'u1', { country: 'Japan' }), makeAlert('B', 'u2', { country: 'Japan' })],
  });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  const rows = insertedRows(world);
  assert.deepEqual(rows.map((r) => r.user_id).sort(), ['u1', 'u2']);
});

test('học bổng đã báo cho người này trong tuần thì không báo lại', async () => {
  const sent = [{ user_id: 'u1', scholarship_id: 's1', alert_id: 'A' }];
  const world = setupWorld({ scholarships: makeScholarships(2), alerts: [makeAlert('A', 'u1', { country: 'Japan' })], sent });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(pairs(insertedRows(world)), ['A:s2']);
});

test('tối đa 10 mỗi theo dõi mỗi tuần: lấy theo thứ tự findUncheckedByRank, phần dư bỏ nhưng vẫn đánh dấu đã xét', async () => {
  const world = setupWorld({ scholarships: makeScholarships(13), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  const expected = Array.from({ length: ALERT_WEEKLY_LIMIT }, (_, i) => `A:s${i + 1}`);
  assert.deepEqual(pairs(insertedRows(world)), expected);
  assert.equal(result.checked, 13);
  assert.equal(result.notified, ALERT_WEEKLY_LIMIT);
  assert.equal(world.checked.size, 13);
});

test('lượt đã dùng trong tuần được trừ: đã báo 8 thì chỉ còn 2', async () => {
  const sent = Array.from({ length: 8 }, (_, i) => ({ user_id: 'u1', scholarship_id: `old${i}`, alert_id: 'A' }));
  const world = setupWorld({ scholarships: makeScholarships(5), alerts: [makeAlert('A', 'u1', { country: 'Japan' })], sent });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(pairs(insertedRows(world)), ['A:s1', 'A:s2']);
});

test('giới hạn tính riêng từng theo dõi: theo dõi của người khác không bị trừ lượt', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(12),
    alerts: [makeAlert('A', 'u1', { country: 'Japan' }), makeAlert('B', 'u2', { country: 'Japan' })],
  });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  const rows = insertedRows(world);
  assert.equal(rows.filter((r) => r.alert_id === 'A').length, ALERT_WEEKLY_LIMIT);
  assert.equal(rows.filter((r) => r.alert_id === 'B').length, ALERT_WEEKLY_LIMIT);
});

test('hết lượt theo dõi A thì B nhận phần còn lại, nhưng cả người không vượt ngân sách chung mỗi tuần', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(ALERT_WEEKLY_LIMIT + 2),
    alerts: [makeAlert('A', 'u1', { country: 'Japan' }), makeAlert('B', 'u1', { degree: 'Master' })],
  });
  const result = await notificationPipelineService.runScheduled({ now: NOW });
  const rows = insertedRows(world);
  assert.equal(rows.length, NOTIFY_WEEKLY_BUDGET, 'một người tối đa NOTIFY_WEEKLY_BUDGET thông báo học bổng mới mỗi tuần');
  assert.equal(result.budgetCut, ALERT_WEEKLY_LIMIT + 2 - NOTIFY_WEEKLY_BUDGET);
});

test('truy vấn số đã báo tính từ 0h thứ Hai giờ VN của tuần hiện tại', async () => {
  const world = setupWorld({ scholarships: makeScholarships(1), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(world.sinceCalls, ['2026-11-09T00:00:00+07:00']);
});

test('tắt rồi bật: học bổng thêm trước enabled_at không báo, từ enabled_at trở đi thì báo', async () => {
  const scholarships = [
    { id: 'before', created_at: '2026-11-09T23:59:59' },
    { id: 'exact', created_at: '2026-11-10T00:00:00' },
    { id: 'after', created_at: '2026-11-10T01:00:00.123456' },
  ];
  const world = setupWorld({ scholarships, alerts: [makeAlert('A', 'u1', { country: 'Japan' }, '2026-11-10T00:00:00+00:00')] });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(pairs(insertedRows(world)), ['A:exact', 'A:after']);
  assert.equal(result.checked, 3, 'học bổng bị loại vì mốc vẫn được đánh dấu đã xét');
  assert.equal(world.checked.size, 3);
});

test('created_at không múi giờ là UTC, so với enabled_at có "+00:00" không bị lệch theo múi giờ máy', async () => {
  // 04:00 UTC >= 03:00 UTC. Nếu hiểu created_at là giờ máy (VN +7) thì thành 21:00 UTC hôm trước và bị loại nhầm
  const scholarships = [{ id: 's1', created_at: '2026-11-10T04:00:00' }];
  const world = setupWorld({ scholarships, alerts: [makeAlert('A', 'u1', { country: 'Japan' }, '2026-11-10T03:00:00+00:00')] });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(pairs(insertedRows(world)), ['A:s1']);
});

test('enabled_at ở múi giờ khác (+07:00) vẫn so đúng thời điểm', async () => {
  // 10:00+07:00 = 03:00Z; học bổng 02:59:59Z bị loại, 03:00:00Z được báo
  const scholarships = [
    { id: 'early', created_at: '2026-11-10T02:59:59' },
    { id: 'on', created_at: '2026-11-10T03:00:00' },
  ];
  const world = setupWorld({ scholarships, alerts: [makeAlert('A', 'u1', { country: 'Japan' }, '2026-11-10T10:00:00+07:00')] });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(pairs(insertedRows(world)), ['A:on']);
});

test('ghi thông báo lỗi thì KHÔNG đánh dấu đã xét; chạy lại báo bình thường', async () => {
  const world = setupWorld({ scholarships: makeScholarships(2), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  world.failInsertOnce = true;
  await assert.rejects(alertMatchService.notifyNewScholarships({ now: NOW }), /insert failed/);
  assert.equal(world.markCalls.length, 0);
  assert.equal(world.checked.size, 0);

  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(result, { checked: 2, notified: 2 });
  assert.equal(world.checked.size, 2);
});

test('sập sau khi ghi, trước khi đánh dấu: chạy lại không báo trùng và không trừ lượt hai lần', async () => {
  const world = setupWorld({ scholarships: makeScholarships(12), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  world.failMarkOnce = true;
  await assert.rejects(alertMatchService.notifyNewScholarships({ now: NOW }), /mark failed/);
  assert.equal(world.notifications.length, ALERT_WEEKLY_LIMIT);

  const second = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.equal(second.notified, 0, 'học bổng đã báo hoặc hết lượt thì lượt sau không báo thêm');
  assert.equal(world.notifications.length, ALERT_WEEKLY_LIMIT);
  assert.equal(world.checked.size, 12);
});

test('chạy lần thứ hai sau khi đã đánh dấu: không còn gì để xét', async () => {
  setupWorld({ scholarships: makeScholarships(2), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  const again = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(again, { checked: 0, notified: 0 });
});

test('bộ lọc giống nhau (khác thứ tự khóa) chỉ truy vấn một lần cho mỗi lô id', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(5),
    alerts: [
      makeAlert('A', 'u1', { country: 'Japan', degree: 'Master' }),
      makeAlert('B', 'u2', { degree: 'Master', country: 'Japan' }),
      makeAlert('C', 'u3', { country: 'Korea' }),
    ],
  });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.equal(world.matchCalls.length, 2, 'hai bộ lọc khác nhau, mỗi bộ một lần');
});

test('id học bổng được chia lô khi hỏi bộ lọc, và mỗi lô không vượt ALERT_ID_CHUNK', async () => {
  const total = ALERT_ID_CHUNK * 2 + 5;
  const world = setupWorld({ scholarships: makeScholarships(total), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.equal(world.matchCalls.length, 3);
  assert.ok(world.matchCalls.every((call) => call.ids.length <= ALERT_ID_CHUNK));
  assert.equal(world.markCalls.length, 3);
  assert.ok(world.markCalls.every((call) => call.ids.length <= ALERT_ID_CHUNK));
});

test('ghi thông báo chia lô tối đa ALERT_INSERT_CHUNK dòng', async () => {
  const alerts = Array.from({ length: ALERT_INSERT_CHUNK + 20 }, (_, i) => makeAlert(`A${i}`, `u${i}`, { country: 'Japan' }));
  const world = setupWorld({ scholarships: makeScholarships(1), alerts });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.equal(result.notified, ALERT_INSERT_CHUNK + 20);
  assert.deepEqual(world.insertCalls.map((rows) => rows.length), [ALERT_INSERT_CHUNK, 20]);
});

test('gọi chồng chỉ chạy một lượt, hai lời gọi nhận cùng kết quả', async () => {
  let unchecked = 0;
  const world = setupWorld({ scholarships: makeScholarships(2), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  const original = matchRef.current.findUncheckedByRank;
  matchRef.current.findUncheckedByRank = async () => {
    unchecked += 1;
    return original();
  };
  const [first, second] = await Promise.all([
    alertMatchService.notifyNewScholarships({ now: NOW }),
    alertMatchService.notifyNewScholarships({ now: NOW }),
  ]);
  assert.equal(unchecked, 1);
  assert.deepEqual(first, second);
  assert.equal(world.notifications.length, 2);
});

test('lượt lỗi không kẹt lượt sau: lần gọi kế tiếp chạy lại bình thường', async () => {
  const world = setupWorld({ scholarships: makeScholarships(1), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  world.failInsertOnce = true;
  const overlapped = [alertMatchService.notifyNewScholarships({ now: NOW }), alertMatchService.notifyNewScholarships({ now: NOW })];
  const results = await Promise.allSettled(overlapped);
  assert.deepEqual(results.map((r) => r.status), ['rejected', 'rejected'], 'lời gọi chồng chia sẻ cùng lỗi');

  const next = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(next, { checked: 1, notified: 1 });
});

test('lỗi đọc DB khi lấy học bổng chưa xét cũng không kẹt lượt sau', async () => {
  const world = setupWorld({ scholarships: makeScholarships(1), alerts: [] });
  const original = matchRef.current.findUncheckedByRank;
  matchRef.current.findUncheckedByRank = async () => {
    throw new Error('db down');
  };
  await assert.rejects(alertMatchService.notifyNewScholarships({ now: NOW }), /db down/);
  matchRef.current.findUncheckedByRank = original;
  const next = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.equal(next.checked, 1);
  assert.equal(world.checked.size, 1);
});

// ---------- bộ lọc lỗi ----------

// findMatchingIds ném lỗi cho bộ lọc có country trong `broken` (tối đa failTimes lần); trả bộ đếm số lần thử từng country
const breakFilters = (broken, { failTimes = Infinity, errorInfo = { httpStatus: 400, code: 'PGRST100' } } = {}) => {
  const attempts = {};
  const original = matchRef.current.findMatchingIds;
  matchRef.current.findMatchingIds = async (filters, ids) => {
    const country = filters.country;
    attempts[country] = (attempts[country] ?? 0) + 1;
    if (broken.includes(country) && attempts[country] <= failTimes) throw Object.assign(new Error(`filter ${country} failed`), errorInfo);
    return original(filters, ids);
  };
  return attempts;
};

const silenceWarn = async (run) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return await run();
  } finally {
    console.warn = warn;
  }
};

test('bộ lọc lỗi thoáng qua được thử lại một lần và vẫn báo bình thường', async () => {
  setupWorld({ scholarships: makeScholarships(2), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  const attempts = breakFilters(['Japan'], { failTimes: 1, errorInfo: { httpStatus: 503 } });
  const result = await silenceWarn(() => alertMatchService.notifyNewScholarships({ now: NOW }));
  assert.equal(attempts.Japan, 2);
  assert.equal(result.notified, 2);
});

test('lỗi do chính bộ lọc (400) thì bỏ riêng nó, không thử lại; người khác vẫn được báo và học bổng vẫn đánh dấu', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(2),
    alerts: [makeAlert('bad', 'u1', { country: 'Broken' }), makeAlert('good', 'u2', { country: 'Japan' })],
  });
  const attempts = breakFilters(['Broken']);
  const result = await silenceWarn(() => alertMatchService.notifyNewScholarships({ now: NOW }));
  assert.equal(attempts.Broken, 1);
  assert.deepEqual(pairs(insertedRows(world)), ['good:s1', 'good:s2']);
  assert.equal(result.notified, 2);
  assert.equal(world.checked.size, 2);
});

test('mọi bộ lọc đều lỗi 400 thì vẫn đánh dấu đã xét, job không kẹt mãi', async () => {
  const world = setupWorld({
    scholarships: makeScholarships(2),
    alerts: [makeAlert('A', 'u1', { country: 'X' }), makeAlert('B', 'u2', { country: 'Y' })],
  });
  breakFilters(['X', 'Y']);
  const result = await silenceWarn(() => alertMatchService.notifyNewScholarships({ now: NOW }));
  assert.deepEqual(result, { checked: 2, notified: 0 });
  assert.equal(world.checked.size, 2);
});

const TEMPORARY_ERRORS = {
  'mất mạng (status 0)': { httpStatus: 0 },
  'DB quá tải (503)': { httpStatus: 503 },
  'hết quyền (401)': { httpStatus: 401 },
  'bị giới hạn (429)': { httpStatus: 429 },
  'DB thiếu cột (400 / 42703)': { httpStatus: 400, code: '42703' },
  'PostgREST chưa nạp schema (400 / PGRST200)': { httpStatus: 400, code: 'PGRST200' },
};
for (const [name, errorInfo] of Object.entries(TEMPORARY_ERRORS)) {
  test(`${name} giữa lượt: dừng cả lượt dù bộ lọc trước đã xong, lượt sau báo đủ`, async () => {
    const world = setupWorld({
      scholarships: makeScholarships(2),
      alerts: [makeAlert('good', 'u1', { country: 'Japan' }), makeAlert('late', 'u2', { country: 'Korea' })],
    });
    const original = matchRef.current.findMatchingIds;
    const attempts = breakFilters(['Korea'], { errorInfo });
    await assert.rejects(alertMatchService.notifyNewScholarships({ now: NOW }), /failed/);
    assert.equal(attempts.Korea, 2);
    assert.equal(world.insertCalls.length, 0);
    assert.equal(world.checked.size, 0);

    matchRef.current.findMatchingIds = original;
    const result = await alertMatchService.notifyNewScholarships({ now: NOW });
    assert.deepEqual(result, { checked: 2, notified: 4 });
  });
}

test('xóa rồi tạo lại cùng bộ lọc (khác thứ tự khóa) không được thêm lượt; bộ lọc khác và người khác không bị tính', async () => {
  const sent = Array.from({ length: ALERT_WEEKLY_LIMIT }, (_, i) => (
    { user_id: 'u1', scholarship_id: `old${i}`, alert_id: null, alert_filters: { degree: 'Master', country: 'Japan' } }
  ));
  const world = setupWorld({
    scholarships: makeScholarships(1),
    alerts: [
      makeAlert('again', 'u1', { country: 'Japan', degree: 'Master' }),
      makeAlert('other', 'u1', { country: 'Japan' }),
      makeAlert('neighbor', 'u2', { country: 'Japan', degree: 'Master' }),
    ],
    sent,
  });
  // Chỉ xét lượt theo từng bộ lọc: lịch sử tuần không tính vào ngân sách chung của người
  notificationRef.current.findNewMatchUsersSince = async () => [];
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(pairs(insertedRows(world)), ['other:s1', 'neighbor:s1']);
});

test('lượt mọi bộ lọc lỗi không kẹt lượt sau: DB hồi lại thì báo đủ', async () => {
  setupWorld({ scholarships: makeScholarships(1), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  const original = matchRef.current.findMatchingIds;
  matchRef.current.findMatchingIds = async () => {
    throw new Error('db down');
  };
  await assert.rejects(silenceWarn(() => alertMatchService.notifyNewScholarships({ now: NOW })), /db down/);
  matchRef.current.findMatchingIds = original;
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(result, { checked: 1, notified: 1 });
});

test('ALERT_ID_CHUNK là 50: học bổng chia lô 50 khi hỏi bộ lọc', async () => {
  assert.equal(ALERT_ID_CHUNK, 50);
  const world = setupWorld({ scholarships: makeScholarships(120), alerts: [makeAlert('A', 'u1', { country: 'Japan' })] });
  await alertMatchService.notifyNewScholarships({ now: NOW });
  assert.deepEqual(world.matchCalls.map((call) => call.ids.length), [50, 50, 20]);
});

test('sập trước khi đánh dấu, chạy lại sang tuần mới: cặp đã báo tuần trước không trừ lượt tuần này', async () => {
  const lastWeek = '2026-11-08T16:00:00+00:00'; // Chủ nhật 23h giờ VN
  const sent = Array.from({ length: ALERT_WEEKLY_LIMIT }, (_, i) => (
    { user_id: 'u1', scholarship_id: `s${i + 1}`, alert_id: 'A', created_at: lastWeek }
  ));
  const world = setupWorld({
    scholarships: makeScholarships(ALERT_WEEKLY_LIMIT * 2, '2026-11-08T10:00:00'),
    alerts: [makeAlert('A', 'u1', { country: 'Japan' })],
    sent,
  });
  const result = await alertMatchService.notifyNewScholarships({ now: NOW });
  const expected = Array.from({ length: ALERT_WEEKLY_LIMIT }, (_, i) => `A:s${ALERT_WEEKLY_LIMIT + i + 1}`);
  assert.deepEqual(pairs(insertedRows(world)), expected);
  assert.equal(result.notified, ALERT_WEEKLY_LIMIT);
});
