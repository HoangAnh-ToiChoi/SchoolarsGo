import test from 'node:test';
import assert from 'node:assert/strict';
import { toRow } from '~/ingestion/toRow.js';
import { extractInfo } from '~/ingestion/extract.js';
import { createStore } from '~/ingestion/store.js';
import { VN_TODAY_SQL } from '~/utils/deadline.js';
import { NOW, rawPost } from './helpers.js';

// NOW = 2026-11-08 00:00Z = 07:00 ngày 08/11 giờ VN
const rowFor = (info) => toRow({ post: rawPost(), info, score: 50, now: NOW });

test('toRow ghi hạn dạng ngày VN chuẩn (chuỗi, không phải Date) và mở tới hết ngày hạn', () => {
  assert.equal(rowFor({ deadline: '2026-11-08' }).deadline, '2026-11-08');
  assert.equal(rowFor({ deadline: '2026-11-08' }).is_active, true, 'hôm nay là ngày hạn: còn mở');
  assert.equal(rowFor({ deadline: '2026-11-07' }).is_active, false);
  assert.equal(rowFor({ deadline: null }).deadline, null);
  assert.equal(rowFor({ deadline: null }).is_active, true);
});

test('toRow quy nước và mức tài trợ về giá trị chuẩn chung với admin', () => {
  const row = rowFor({ country: 'UK', coverage: 'Tuition Only' });
  assert.equal(row.country, 'United Kingdom');
  assert.equal(row.coverage, 'Tuition');
  assert.equal(rowFor({}).country, 'International');
  assert.equal(rowFor({}).coverage, null);
});

test('extract: "tuition waiver" → Tuition (khớp bộ lọc "Học phí")', () => {
  const info = extractInfo(rawPost({ contentText: 'This award is a tuition waiver for 2 years.' }), { now: NOW });
  assert.equal(info.coverage, 'Tuition');
});

test('store: tắt học bổng quá hạn và đọc hạn dòng cũ theo ngày VN, không theo now() thời điểm', async () => {
  const sqls = [];
  const db = { query: async (sql) => { sqls.push(sql); return { rows: [], rowCount: 0 }; } };
  const store = createStore(db);
  await store.deactivateExpired();
  await store.findExisting({ dedupKeys: ['x'], sourceUrls: [] });
  assert.ok(sqls[0].includes(`deadline < ${VN_TODAY_SQL}`));
  assert.ok(!/deadline\s*<\s*now\(\)/.test(sqls[0]));
  assert.match(sqls[1], /to_char\(deadline, 'YYYY-MM-DD'\) AS deadline/);
});
