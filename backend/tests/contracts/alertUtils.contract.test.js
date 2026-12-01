import test from 'node:test';
import assert from 'node:assert/strict';

import { SUPABASE_MAX_ROWS } from '~/constants/supabase.js';
import { chunk } from '~/utils/chunk.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';
import { parseUtc, vnWeekStart } from '~/utils/deadline.js';

// ---------- chunk ----------

test('chunk chia mảng thành các lô tối đa size phần tử, giữ thứ tự', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([1, 2, 3, 4], 2), [[1, 2], [3, 4]]);
  assert.deepEqual(chunk([1], 100), [[1]]);
});

test('chunk: mảng rỗng cho ra không lô nào', () => {
  assert.deepEqual(chunk([], 3), []);
});

// ---------- fetchAllPages ----------

// Truy vấn giả: range(from, to) trả lát cắt của `rows` như PostgREST (kèm to là chỉ số cuối, gồm cả to)
const fakePages = (rows, { failAtCall = null } = {}) => {
  const ranges = [];
  const buildQuery = () => ({
    range: async (from, to) => {
      ranges.push([from, to]);
      if (failAtCall === ranges.length) return { data: null, error: new Error('page failed') };
      return { data: rows.slice(from, to + 1), error: null };
    },
  });
  return { ranges, buildQuery };
};

const makeRows = (count) => Array.from({ length: count }, (_, i) => ({ id: i }));

test('fetchAllPages: ít hơn một trang thì chỉ gọi một lần', async () => {
  const { ranges, buildQuery } = fakePages(makeRows(5));
  const rows = await fetchAllPages(buildQuery);
  assert.equal(rows.length, 5);
  assert.deepEqual(ranges, [[0, SUPABASE_MAX_ROWS - 1]]);
});

test('fetchAllPages: nhiều trang được nối lại đủ và đúng thứ tự', async () => {
  const total = SUPABASE_MAX_ROWS * 2 + 37;
  const { ranges, buildQuery } = fakePages(makeRows(total));
  const rows = await fetchAllPages(buildQuery);
  assert.equal(rows.length, total);
  assert.deepEqual(rows.map((r) => r.id), makeRows(total).map((r) => r.id));
  assert.deepEqual(ranges, [
    [0, SUPABASE_MAX_ROWS - 1],
    [SUPABASE_MAX_ROWS, SUPABASE_MAX_ROWS * 2 - 1],
    [SUPABASE_MAX_ROWS * 2, SUPABASE_MAX_ROWS * 3 - 1],
  ]);
});

test('fetchAllPages: đúng bội số kích thước trang thì hỏi thêm một trang rỗng rồi dừng', async () => {
  const { ranges, buildQuery } = fakePages(makeRows(SUPABASE_MAX_ROWS * 2));
  const rows = await fetchAllPages(buildQuery);
  assert.equal(rows.length, SUPABASE_MAX_ROWS * 2);
  assert.equal(ranges.length, 3);
});

test('fetchAllPages: không có dòng nào trả mảng rỗng', async () => {
  const { buildQuery } = fakePages([]);
  assert.deepEqual(await fetchAllPages(buildQuery), []);
});

test('fetchAllPages: dựng truy vấn mới cho mỗi trang', async () => {
  let built = 0;
  const { buildQuery } = fakePages(makeRows(SUPABASE_MAX_ROWS + 1));
  await fetchAllPages(() => {
    built += 1;
    return buildQuery();
  });
  assert.equal(built, 2);
});

test('fetchAllPages: lỗi ở một trang thì ném lỗi đó, không trả dữ liệu thiếu', async () => {
  const { buildQuery } = fakePages(makeRows(SUPABASE_MAX_ROWS * 3), { failAtCall: 2 });
  await assert.rejects(fetchAllPages(buildQuery), /page failed/);
});

// ---------- vnWeekStart ----------

test('vnWeekStart: giữa tuần trả 0h thứ Hai của tuần đó theo giờ VN', () => {
  assert.equal(vnWeekStart(new Date('2026-11-10T03:00:00Z')), '2026-11-09T00:00:00+07:00'); // thứ Ba
  assert.equal(vnWeekStart(new Date('2026-11-12T12:00:00Z')), '2026-11-09T00:00:00+07:00'); // thứ Năm
});

test('vnWeekStart: đúng 0h thứ Hai giờ VN (Chủ nhật 17:00 UTC) là tuần mới', () => {
  assert.equal(vnWeekStart(new Date('2026-11-08T17:00:00Z')), '2026-11-09T00:00:00+07:00');
});

test('vnWeekStart: 1 giây trước 0h thứ Hai giờ VN vẫn là tuần cũ', () => {
  assert.equal(vnWeekStart(new Date('2026-11-08T16:59:59Z')), '2026-11-02T00:00:00+07:00');
});

test('vnWeekStart: Chủ nhật cuối tuần về thứ Hai 6 ngày trước, kể cả khi UTC vẫn là thứ Bảy', () => {
  // 20:00 UTC thứ Bảy 07/11 = 03:00 Chủ nhật 08/11 giờ VN
  assert.equal(vnWeekStart(new Date('2026-11-07T20:00:00Z')), '2026-11-02T00:00:00+07:00');
});

test('vnWeekStart: thứ Hai lúc 0h–7h sáng VN (UTC còn là Chủ nhật) thuộc tuần mới', () => {
  assert.equal(vnWeekStart(new Date('2026-11-08T20:00:00Z')), '2026-11-09T00:00:00+07:00');
});

test('vnWeekStart: qua ranh giới tháng và năm', () => {
  assert.equal(vnWeekStart(new Date('2027-01-01T00:00:00Z')), '2026-12-28T00:00:00+07:00'); // thứ Sáu
  assert.equal(vnWeekStart(new Date('2026-12-01T00:00:00Z')), '2026-11-30T00:00:00+07:00'); // thứ Ba
});

test('vnWeekStart trả chuỗi có múi giờ, đổi ra thời điểm UTC đúng', () => {
  assert.equal(new Date(vnWeekStart(new Date('2026-11-10T03:00:00Z'))).toISOString(), '2026-11-08T17:00:00.000Z');
});

// ---------- parseUtc ----------

test('parseUtc: chuỗi không múi giờ (cột TIMESTAMP) được hiểu là UTC', () => {
  assert.equal(parseUtc('2026-11-10T04:00:00'), Date.parse('2026-11-10T04:00:00Z'));
  assert.equal(parseUtc('2026-11-10T04:00:00.123456'), Date.parse('2026-11-10T04:00:00.123Z'));
});

test('parseUtc: chuỗi có múi giờ giữ nguyên thời điểm', () => {
  const instant = Date.parse('2026-11-10T04:00:00Z');
  assert.equal(parseUtc('2026-11-10T04:00:00Z'), instant);
  assert.equal(parseUtc('2026-11-10T04:00:00+00:00'), instant);
  assert.equal(parseUtc('2026-11-10T11:00:00+07:00'), instant);
  assert.equal(parseUtc('2026-11-09T23:00:00-0500'), instant);
  assert.equal(parseUtc('2026-11-10T04:00:00z'), instant);
});

test('parseUtc: không múi giờ và có +00:00 cho cùng kết quả (so sánh created_at với enabled_at)', () => {
  assert.equal(parseUtc('2026-11-10T04:00:00'), parseUtc('2026-11-10T04:00:00+00:00'));
});
