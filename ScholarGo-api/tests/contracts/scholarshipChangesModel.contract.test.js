import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

import { srcUrl } from './helpers/mockService.js';

const calls = [];
mock.module(srcUrl('configs/database.config.js'), {
  namedExports: {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [] };
    },
  },
});
const { default: scholarshipChangesModel } = await import('~/models/scholarship/scholarshipChanges.model.js');

// Viết trần `ORDER BY updated_at` thì Postgres xếp theo cột kết quả cùng tên (chữ, cắt tới giây): 600 dòng cập nhật
// trong 3 giây, trang 200 dòng, mất 154 dòng sau trang đầu
test('findChanges xếp theo cột gốc của bảng, cùng độ chính xác với con trỏ trang', async () => {
  await scholarshipChangesModel.findChanges({ since: null, afterId: null, limit: 200 });

  const [{ sql, params }] = calls;
  const orderBy = sql.match(/ORDER BY (.+)/)[1];
  assert.equal(orderBy.trim(), 'scholarships.updated_at, scholarships.id');
  assert.deepEqual(params, [null, null, 200]);
});
