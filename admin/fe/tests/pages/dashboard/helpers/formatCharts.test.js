import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatCharts } from '~/pages/dashboard/helpers/formatCharts.js';

const EMPTY = { usersByWeek: [], applicationsByStatus: [], scholarshipsByCountry: [], viewsByDay: [], ingestionByWeek: [] };

describe('formatCharts', () => {
  it('trả về mảng rỗng khi chưa có dữ liệu', () => {
    assert.deepEqual(formatCharts(EMPTY), { users: [], statuses: [], countries: [], views: [], ingestion: [] });
  });

  it('ánh xạ nhãn tiếng Việt cho trạng thái và nước; dòng gộp ghi "Khác"; trạng thái lạ giữ nguyên', () => {
    const result = formatCharts({
      ...EMPTY,
      usersByWeek: [{ week: '2026-12-21', count: 12 }],
      applicationsByStatus: [{ status: 'submitted', count: 7 }, { status: 'custom_status', count: 2 }],
      scholarshipsByCountry: [{ country: null, count: 5 }],
    });

    assert.deepEqual(result.users, [{ label: '21/12', value: 12 }]);
    assert.deepEqual(result.statuses, [{ label: 'Đã nộp', value: 7 }, { label: 'custom_status', value: 2 }]);
    assert.deepEqual(result.countries, [{ label: 'Khác', value: 5 }]);
  });
});
