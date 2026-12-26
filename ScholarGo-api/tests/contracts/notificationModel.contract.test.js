// notification.model trên Supabase giả: job đọc hết trang (PostgREST cắt 1000 dòng), khóa chống trùng có ngày hạn.
import test from 'node:test';
import assert from 'node:assert/strict';

import { mockSupabase } from './helpers/mockService.js';
import { SUPABASE_MAX_ROWS } from '~/constants/supabase.js';
import { NOTIFICATION_UNIQUE_KEY } from '~/constants/notification.js';

const supabaseRef = mockSupabase();
const { default: notificationModel } = await import('~/models/notification/notification.model.js');
const { default: comebackModel } = await import('~/models/notification/comeback.model.js');

/** Bảng giả: ghi lại lời gọi; range() trả đúng một trang và luôn cắt ở SUPABASE_MAX_ROWS như PostgREST. */
const cappedSupabase = (rowsByTable) => {
  const calls = [];
  const from = (table) => {
    const builder = new Proxy({}, {
      get(_, method) {
        if (method === 'range') {
          return (start, end) => {
            calls.push([table, 'range', start, end]);
            const stop = Math.min(end + 1, start + SUPABASE_MAX_ROWS);
            return Promise.resolve({ data: rowsByTable[table].slice(start, stop), error: null });
          };
        }
        if (method === 'then') return (done) => Promise.resolve({ data: [], error: null }).then(done);
        return (...args) => {
          calls.push([table, method, ...args]);
          return builder;
        };
      },
    });
    return builder;
  };
  supabaseRef.current = { from };
  return calls;
};

const savedRows = (count) => Array.from({ length: count }, (_, i) => ({
  id: `sv${String(i).padStart(5, '0')}`,
  user_id: `u${i}`,
  scholarship_id: 's1',
  scholarships: { deadline: '2026-11-15T00:00:00' },
}));

test('job (userId = null) đọc đủ 2500 mục đã lưu qua 3 trang, thứ tự id cố định, không lọc người', async () => {
  const calls = cappedSupabase({ saved_scholarships: savedRows(2500) });
  const rows = await notificationModel.findSavedDueBetween('2026-11-10', '2026-11-25');
  assert.equal(rows.length, 2500);
  assert.equal(new Set(rows.map((r) => r.user_id)).size, 2500);
  const ranges = calls.filter(([, method]) => method === 'range').map(([, , start]) => start);
  assert.deepEqual(ranges, [0, 1000, 2000]);
  assert.ok(calls.some(([, method, column]) => method === 'order' && column === 'id'));
  assert.ok(!calls.some(([, method, column]) => method === 'eq' && column === 'user_id'));
});

test('đơn: đọc đủ mọi trang, mọi trạng thái (không lọc status) và trả status', async () => {
  const applications = savedRows(1001).map((row, i) => ({ ...row, status: i % 2 ? 'submitted' : 'draft' }));
  const calls = cappedSupabase({ applications });
  const rows = await notificationModel.findApplicationsDueBetween('2026-11-10', '2026-11-25', 'u1');
  assert.equal(rows.length, 1001);
  assert.deepEqual(rows[1], { user_id: 'u1', scholarship_id: 's1', application_id: 'sv00001', status: 'submitted', deadline: '2026-11-15T00:00:00' });
  assert.ok(!calls.some(([, method, column]) => method === 'eq' && column === 'status'));
  assert.ok(calls.some(([, method, column, value]) => method === 'eq' && column === 'user_id' && value === 'u1'));
});

test('insertIgnoreDuplicates: khóa chống trùng gồm ngày hạn (new_match cũng đi qua đây)', async () => {
  const calls = cappedSupabase({});
  await notificationModel.insertIgnoreDuplicates([{ user_id: 'u1', type: 'new_match', scholarship_id: 's1', milestone: 0 }]);
  const upsert = calls.find(([, method]) => method === 'upsert');
  assert.deepEqual(upsert[3], { onConflict: NOTIFICATION_UNIQUE_KEY, ignoreDuplicates: true });
  assert.match(NOTIFICATION_UNIQUE_KEY, /deadline_day/);
});

test('mời quay lại: chỉ đọc học bổng đang bật, còn ít nhất 7 ngày (giờ VN) hoặc chưa rõ hạn', async () => {
  const calls = cappedSupabase({ scholarships: [] });
  // 18:00 UTC ngày 14 là ngày 15 giờ VN, cộng 7 ngày
  await comebackModel.findOpenScholarships(new Date('2026-12-14T18:00:00Z'));
  assert.ok(calls.some(([, method, ...args]) => method === 'eq' && args.join() === 'is_active,true'));
  assert.ok(calls.some(([, method, filter]) => method === 'or' && filter === 'deadline.is.null,deadline.gte.2026-12-22'));
});

test('mời quay lại gửi bù: chỉ đọc dòng mức 3 chưa vào mail, từ mốc đã cho', async () => {
  const calls = cappedSupabase({ notifications: [] });
  await notificationModel.findUnmailedComebacks('2026-12-13T03:00:00.000Z');
  const has = (method, ...args) => calls.some(([, name, ...rest]) => name === method && rest.join() === args.join());
  assert.ok(has('eq', 'type', 'new_match') && has('eq', 'match_level', 3) && has('is', 'mailed_at', null));
  assert.ok(has('gte', 'created_at', '2026-12-13T03:00:00.000Z'));
});
