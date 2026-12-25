import test from 'node:test';
import assert from 'node:assert/strict';

import { mockSupabase } from './helpers/mockService.js';

const supabaseRef = mockSupabase();
const { default: chatModel } = await import('~/models/chat/chat.model.js');

const ID = '9b1f0c2e-2027-4c4c-8a8a-00000000c027';

// Supabase giả: ghi lại mọi lời gọi theo thứ tự rồi trả `result`
function recordingSupabase(result) {
  const calls = [];
  const builder = new Proxy({}, {
    get(_, method) {
      if (method === 'then') return resolve => resolve(result);
      return (...args) => {
        calls.push([method, ...args]);
        return builder;
      };
    },
  });
  supabaseRef.current = { from: table => { calls.push(['from', table]); return builder; } };
  return calls;
}

test('findOpenById: đúng một học bổng theo id, chỉ khi còn mở, chọn cột cụ thể', async () => {
  const calls = recordingSupabase({ data: { title: 'Chevening' }, error: null });

  assert.deepEqual(await chatModel.findOpenById(ID), { title: 'Chevening' });

  assert.deepEqual(calls[0], ['from', 'scholarships']);
  const columns = calls.find(([method]) => method === 'select')[1];
  assert.doesNotMatch(columns, /\*/);
  assert.match(columns, /\bcoverage\b/);
  const equals = calls.filter(([method]) => method === 'eq').map(([, column, value]) => [column, value]);
  assert.deepEqual(equals, [['is_active', true], ['id', ID]]);
  assert.match(calls.find(([method]) => method === 'or')[1], /^deadline\.is\.null,deadline\.gte\.\d{4}-\d{2}-\d{2}$/);
  assert.ok(calls.some(([method]) => method === 'maybeSingle'));
});

test('findOpenById: không có → null; lỗi DB → ném lỗi', async () => {
  recordingSupabase({ data: null, error: null });
  assert.equal(await chatModel.findOpenById(ID), null);

  recordingSupabase({ data: null, error: new Error('db down') });
  await assert.rejects(chatModel.findOpenById(ID), /db down/);
});
