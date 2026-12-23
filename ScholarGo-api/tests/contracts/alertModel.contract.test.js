import test from 'node:test';
import assert from 'node:assert/strict';

import { mockSupabase } from './helpers/mockService.js';
import { SUPABASE_MAX_ROWS } from '~/constants/supabase.js';

// Model gọi getSupabase() nên giả lập configs/supabase.js trước khi nạp model
const supabaseRef = mockSupabase();
const { default: alertModel } = await import('~/models/alert.model.js');
const { default: alertMatchModel } = await import('~/models/alertMatch.model.js');

/**
 * Supabase giả ghi lại mọi lời gọi trên chuỗi truy vấn. `resolve(calls, table)` quyết định kết quả khi chuỗi được await
 * (range() cũng được await trực tiếp nên trả cùng builder).
 */
const recordingSupabase = (resolve = () => ({ data: [], count: 0, error: null })) => {
  const calls = [];
  const tables = [];
  const builder = new Proxy({}, {
    get(_, method) {
      if (method === 'then') return (done, fail) => Promise.resolve(resolve(calls, tables.at(-1))).then(done, fail);
      return (...args) => {
        calls.push([method, ...args]);
        return builder;
      };
    },
  });
  supabaseRef.current = { from: (table) => { tables.push(table); return builder; } };
  return { calls, tables };
};

const called = (calls, method, ...args) =>
  calls.some(([m, ...a]) => m === method && args.every((arg, i) => JSON.stringify(a[i]) === JSON.stringify(arg)));
const orFilters = (calls) => calls.filter(([method]) => method === 'or').map(([, filter]) => filter);

// ---------- AlertModel ----------

test('AlertModel.findByIdAndUser lọc theo cả id lẫn user_id, không SELECT *', async () => {
  const { calls, tables } = recordingSupabase(() => ({ data: null, error: null }));
  const found = await alertModel.findByIdAndUser('a1', 'u1');
  assert.equal(found, null);
  assert.equal(tables[0], 'scholarship_alerts');
  assert.ok(called(calls, 'eq', 'id', 'a1'));
  assert.ok(called(calls, 'eq', 'user_id', 'u1'));
  const [, columns] = calls.find(([m]) => m === 'select');
  assert.notEqual(columns.trim(), '*');
});

test('AlertModel.create dùng upsert bỏ qua trùng theo (user_id, filters); trùng thì trả null', async () => {
  const { calls } = recordingSupabase(() => ({ data: null, error: null }));
  const created = await alertModel.create('u1', { country: 'Japan' });
  assert.equal(created, null);
  const [, row, options] = calls.find(([m]) => m === 'upsert');
  assert.deepEqual(row, { user_id: 'u1', filters: { country: 'Japan' } });
  assert.deepEqual(options, { onConflict: 'user_id,filters', ignoreDuplicates: true });
});

test('AlertModel.update lọc theo id và user_id', async () => {
  const { calls } = recordingSupabase(() => ({ data: { id: 'a1' }, error: null }));
  await alertModel.update('a1', 'u1', { enabled: false });
  assert.ok(called(calls, 'update', { enabled: false }));
  assert.ok(called(calls, 'eq', 'id', 'a1'));
  assert.ok(called(calls, 'eq', 'user_id', 'u1'));
});

test('AlertModel.deleteByIdAndUser lọc theo user_id và trả số dòng đã xóa', async () => {
  const { calls } = recordingSupabase(() => ({ count: 1, error: null }));
  assert.equal(await alertModel.deleteByIdAndUser('a1', 'u1'), 1);
  assert.ok(called(calls, 'eq', 'user_id', 'u1'));
  assert.ok(called(calls, 'delete', { count: 'exact' }));
});

test('AlertModel ném lại lỗi DB', async () => {
  recordingSupabase(() => ({ data: null, error: new Error('db down') }));
  await assert.rejects(alertModel.findAllByUser('u1'), /db down/);
});

test('AlertModel.findEnabled chỉ lấy theo dõi đang bật của tài khoản còn hoạt động, tạo sớm trước, đọc hết các trang', async () => {
  const total = SUPABASE_MAX_ROWS + 3;
  const all = Array.from({ length: total }, (_, i) => ({ id: `a${i}` }));
  const { calls } = recordingSupabase((recorded) => {
    const [, from, to] = recorded.findLast(([m]) => m === 'range');
    return { data: all.slice(from, to + 1), error: null };
  });
  const rows = await alertModel.findEnabled();
  assert.equal(rows.length, total);
  assert.ok(called(calls, 'eq', 'enabled', true));
  assert.ok(called(calls, 'eq', 'users.is_active', true));
  assert.ok(called(calls, 'order', 'created_at', { ascending: true }));
});

// ---------- AlertMatchModel ----------

test('AlertMatchModel.findUncheckedByRank: học bổng đang mở chưa xét, điểm cao trước rồi hạn gần trước, tối đa một trang', async () => {
  const { calls } = recordingSupabase(() => ({ data: [{ id: 's1' }], error: null }));
  await alertMatchModel.findUncheckedByRank();
  assert.ok(called(calls, 'eq', 'is_active', true));
  assert.ok(called(calls, 'is', 'alerts_checked_at', null));
  const orders = calls.filter(([m]) => m === 'order').map(([, column]) => column);
  assert.deepEqual(orders, ['relevance_score', 'deadline']);
  assert.ok(called(calls, 'order', 'relevance_score', { ascending: false }));
  assert.ok(called(calls, 'order', 'deadline', { ascending: true, nullsFirst: false }));
  assert.ok(called(calls, 'limit', SUPABASE_MAX_ROWS));
});

test('AlertMatchModel.findMatchingIds dùng đúng luật lọc trang chủ (applyScholarshipFilters) và chỉ xét học bổng còn mở', async () => {
  const { calls } = recordingSupabase(() => ({ data: [{ id: 's1' }, { id: 's3' }], error: null }));
  const ids = await alertMatchModel.findMatchingIds(
    { country: 'Japan', degree: 'Master', min_gpa: 3.2, min_ielts: 6.5, amount_min: 1000, search: 'Harvard, MIT', coverage: 'Full', language: 'English', field: 'Eng' },
    ['s1', 's2', 's3']
  );
  assert.deepEqual(ids, ['s1', 's3']);
  assert.ok(called(calls, 'in', 'id', ['s1', 's2', 's3']));
  assert.ok(called(calls, 'eq', 'is_active', true));
  assert.ok(called(calls, 'ilike', 'country', '%Japan%'));
  assert.ok(called(calls, 'ilike', 'field_of_study', '%Eng%'));
  assert.ok(orFilters(calls).includes('degree.eq.Master,degree.eq.Any'), 'theo dõi Master gồm cả học bổng nhận mọi bậc');
  assert.ok(called(calls, 'eq', 'coverage', 'Full'));
  assert.ok(called(calls, 'eq', 'language', 'English'));
  assert.ok(called(calls, 'gte', 'amount', 1000));
  const filters = orFilters(calls);
  assert.ok(filters.includes('min_gpa.is.null,min_gpa.lte.3.2'), 'học bổng không ghi GPA vẫn khớp');
  assert.ok(filters.includes('min_ielts.is.null,min_ielts.lte.6.5'));
  assert.ok(filters.some((f) => f.startsWith('title.ilike."%Harvard, MIT%"')), 'từ khóa có dấu phẩy được bọc nháy');
  assert.ok(filters.some((f) => f.startsWith('deadline.is.null,deadline.gte.')), 'bỏ học bổng đã quá hạn, giữ hạn NULL');
});

test('AlertMatchModel.findMatchingIds gắn HTTP status vào lỗi để service phân loại', async () => {
  recordingSupabase(() => ({ data: null, error: new Error('bad'), status: 414 }));
  await assert.rejects(alertMatchModel.findMatchingIds({}, ['s1']), { httpStatus: 414 });
});

test('AlertMatchModel.findMatchingIds: bộ lọc rỗng trong DB không thêm điều kiện lọc cột nào', async () => {
  const { calls } = recordingSupabase(() => ({ data: [], error: null }));
  await alertMatchModel.findMatchingIds({}, ['s1']);
  assert.ok(!calls.some(([m]) => m === 'ilike'));
  assert.ok(!called(calls, 'eq', 'degree'));
  assert.ok(!orFilters(calls).some((f) => f.startsWith('degree.')));
});

test('AlertMatchModel.findUsedQuotaSince chỉ lấy new_match từ mốc since, có thứ tự cố định để phân trang', async () => {
  const { calls } = recordingSupabase(() => ({ data: [], error: null }));
  await alertMatchModel.findUsedQuotaSince('2026-11-09T00:00:00+07:00');
  assert.ok(called(calls, 'eq', 'type', 'new_match'));
  assert.ok(called(calls, 'gte', 'created_at', '2026-11-09T00:00:00+07:00'));
  const orders = calls.filter(([m]) => m === 'order').map(([, column]) => column);
  assert.deepEqual(orders, ['created_at', 'id']);
});

test('AlertMatchModel.findNotifiedPairs tra theo học bổng, không giới hạn thời gian', async () => {
  const { calls } = recordingSupabase(() => ({ data: [], error: null }));
  await alertMatchModel.findNotifiedPairs(['s1', 's2']);
  assert.ok(called(calls, 'eq', 'type', 'new_match'));
  assert.ok(called(calls, 'in', 'scholarship_id', ['s1', 's2']));
  assert.ok(!calls.some(([m]) => m === 'gte'));
});

test('AlertMatchModel.markChecked cập nhật alerts_checked_at cho đúng danh sách id', async () => {
  const { calls } = recordingSupabase(() => ({ error: null }));
  await alertMatchModel.markChecked(['s1', 's2'], '2026-11-10T03:00:00.000Z');
  assert.ok(called(calls, 'update', { alerts_checked_at: '2026-11-10T03:00:00.000Z' }));
  assert.ok(called(calls, 'in', 'id', ['s1', 's2']));
});

test('AlertMatchModel.markChecked ném lỗi DB để lượt sau xét lại', async () => {
  recordingSupabase(() => ({ error: new Error('db down') }));
  await assert.rejects(alertMatchModel.markChecked(['s1'], '2026-11-10T03:00:00.000Z'), /db down/);
});
