import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatAdminCharts } from '~/pages/admin/dashboard/helpers/formatAdminCharts.js';

describe('formatAdminCharts', () => {
  it('trả về hai mảng rỗng khi chưa có dữ liệu', () => {
    assert.deepEqual(formatAdminCharts(null), { regByWeek: [], appByStatus: [] });
  });

  it('chuẩn hóa số đếm và ánh xạ nhãn tiếng Việt cho trạng thái đơn', () => {
    const result = formatAdminCharts({
      userRegistrationsByWeek: [{ week: '2026-W50', count: '12' }, { week: '2026-W51', count: 'abc' }],
      applicationsByStatus: [
        { status: 'submitted', count: '7' },
        { status: 'custom_status', count: 2 },
      ],
    });

    assert.deepEqual(result.regByWeek, [
      { week: '2026-W50', count: 12 },
      { week: '2026-W51', count: 0 },
    ]);
    assert.deepEqual(result.appByStatus, [
      { name: 'Đã nộp', value: 7, status: 'submitted' },
      { name: 'custom_status', value: 2, status: 'custom_status' },
    ]);
  });
});
