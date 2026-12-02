import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

import { mockSupabase, srcUrl } from './helpers/mockService.js';
import { openDeadlineSql, VN_TODAY_SQL } from '~/utils/deadline.js';

// Mọi nơi đọc "học bổng còn mở" phải dùng chung luật ở utils/deadline.js: so NGÀY hôm nay giờ VN, không so now() thời điểm
const sqlCalls = [];
mock.module(srcUrl('configs/database.config.js'), {
  namedExports: {
    query: async (sql, params) => {
      sqlCalls.push({ sql, params });
      return { rows: [], rowCount: 0 };
    },
    queryOne: async (sql, params) => {
      sqlCalls.push({ sql, params });
      return { total: '0' };
    },
  },
});
const supabaseRef = mockSupabase();
const { default: scholarshipModel } = await import('~/models/scholarship.model.js');
const { default: chatModel } = await import('~/models/chat.model.js');
const { default: applicationModel } = await import('~/models/application.model.js');
const { default: adminModel } = await import('~/models/admin.model.js');
const { default: recommendModel } = await import('~/models/recommend.model.js');

function recordingSupabase(result = { data: [], count: 0, error: null }) {
  const calls = [];
  const builder = new Proxy({}, {
    get(_, method) {
      if (method === 'then') return (resolve) => resolve(result);
      return (...args) => {
        calls.push([method, ...args]);
        return builder;
      };
    },
  });
  supabaseRef.current = { from: () => builder };
  return calls;
}

// Ngày, không phải thời điểm ISO: "deadline.gte.2026-12-10" chứ không "deadline.gte.2026-12-10T00:01:00.000Z"
const OPEN_FILTER = /^deadline\.is\.null,deadline\.gte\.\d{4}-\d{2}-\d{2}$/;
const usesOpenRule = (calls) => {
  const active = calls.some(([m, column, value]) => m === 'eq' && column === 'is_active' && value === true);
  const open = calls.some(([m, filter]) => m === 'or' && OPEN_FILTER.test(filter));
  return active && open;
};

const SUPABASE_READERS = {
  'scholarship.findAll': () => scholarshipModel.findAll({}, 10, 0),
  'scholarship.findFeatured': () => scholarshipModel.findFeatured(),
  'scholarship.findByIdOrSlug': () => scholarshipModel.findByIdOrSlug('mext', { isUuid: false }),
  'chat.findScholarships': () => chatModel.findScholarships({}, 8),
  'application.isScholarshipOpen': () => applicationModel.isScholarshipOpen('s1'),
};
for (const [name, run] of Object.entries(SUPABASE_READERS)) {
  test(`${name}: còn mở = chưa tắt và ngày hạn >= hôm nay giờ VN (luật chung)`, async () => {
    const calls = recordingSupabase({ data: null, count: 0, error: null });
    await run();
    assert.ok(usesOpenRule(calls), JSON.stringify(calls));
  });
}

test('application.isScholarshipOpen: không tìm thấy dòng còn mở → false (service ném SCHOLARSHIP_CLOSED)', async () => {
  recordingSupabase({ data: null, error: null });
  assert.equal(await applicationModel.isScholarshipOpen('s1'), false);
  recordingSupabase({ data: { id: 's1' }, error: null });
  assert.equal(await applicationModel.isScholarshipOpen('s1'), true);
});

test('chat.findScholarships: bậc Master gồm cả học bổng Any (luật chung của bộ lọc)', async () => {
  const calls = recordingSupabase();
  await chatModel.findScholarships({ degree: 'Master' }, 8);
  assert.ok(calls.some(([m, filter]) => m === 'or' && filter === 'degree.eq.Master,degree.eq.Any'));
});

test('admin.countActiveScholarships ("Học bổng còn hạn"): cùng luật hạn nộp, không còn deadline > NOW()', async () => {
  await adminModel.countActiveScholarships();
  const { sql } = sqlCalls.at(-1);
  assert.ok(sql.includes(openDeadlineSql()));
  assert.ok(!/deadline\s*>\s*NOW\(\)/i.test(sql));
});

test('recommend.findCandidates: cùng luật hạn nộp và trả hạn dạng ngày (không để pg đổi theo giờ máy)', async () => {
  await recommendModel.findCandidates();
  const { sql } = sqlCalls.at(-1);
  assert.ok(sql.includes(VN_TODAY_SQL));
  assert.ok(!/deadline\s*>=\s*now\(\)/i.test(sql));
  assert.match(sql, /to_char\(deadline, 'YYYY-MM-DD'\) AS deadline/);
});
