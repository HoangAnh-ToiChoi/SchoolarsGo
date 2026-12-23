import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildListFilters } from '~/utils/listFilters.js';

describe('buildListFilters', () => {
  it('chỉ có trang và số dòng khi chưa lọc gì', () => {
    assert.deepEqual(buildListFilters({ page: 1, search: '', role: '', status: '' }), { page: 1, limit: 20 });
  });

  it('thêm từ khóa, role, trạng thái khi có giá trị', () => {
    const filters = buildListFilters({ page: 3, search: 'an', role: 'admin', status: 'inactive' });
    assert.deepEqual(filters, { page: 3, limit: 20, search: 'an', role: 'admin', status: 'inactive' });
  });
});
