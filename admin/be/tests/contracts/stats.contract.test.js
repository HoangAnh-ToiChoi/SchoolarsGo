import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

import { openDeadlineSql } from '~/utils/deadline.js';
import { srcUrl } from './helpers/mockService.js';

const sqlCalls = [];
mock.module(srcUrl('configs/database.config.js'), {
  namedExports: { queryOne: async sql => { sqlCalls.push(sql); return {}; }, query: async () => ({ rows: [] }), pool: {}, runInTransaction: async () => {} },
});
const { default: statsModel } = await import('~/models/stats.model.js');

test('ô "Học bổng còn hạn": cùng luật hạn nộp với web sinh viên, không dùng deadline > NOW()', async () => {
  await statsModel.getSummary();
  const sql = sqlCalls.at(-1);
  assert.ok(sql.includes(openDeadlineSql()));
  assert.ok(!/deadline\s*>\s*NOW\(\)/i.test(sql));
});
