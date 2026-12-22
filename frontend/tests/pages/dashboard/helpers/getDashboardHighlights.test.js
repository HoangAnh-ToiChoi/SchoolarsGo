import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getDashboardHighlights } from '~/pages/dashboard/helpers/getDashboardHighlights.js';

describe('getDashboardHighlights', () => {
  const now = new Date('2026-12-10T00:00:00Z');

  it('đếm số học bổng sắp tới hạn trong 7 ngày và tìm đơn nháp gấp nhất', () => {
    const upcomingDeadlines = [
      { id: 's1', deadline: '2026-12-13' }, // 3 ngày
      { id: 's2', deadline: '2026-12-17' }, // 7 ngày
      { id: 's3', deadline: '2026-12-25' }, // 15 ngày
    ];
    const applications = [
      { id: 'a1', status: 'submitted', scholarship: { title: 'Submitted', deadline: '2026-12-11' } },
      { id: 'a2', status: 'draft', scholarship: { title: 'MEXT', deadline: '2026-12-15' } },
      { id: 'a3', status: 'draft', scholarship: { title: 'DAAD', deadline: '2026-12-20' } },
    ];

    const res = getDashboardHighlights({ upcomingDeadlines, applications, now });
    assert.equal(res.urgentWeekCount, 2);
    assert.equal(res.urgentDraftApp.id, 'a2');
    assert.equal(res.urgentDraftDays, 5);
  });

  it('trả 0 và null khi không có dữ liệu', () => {
    const res = getDashboardHighlights({ upcomingDeadlines: [], applications: [], now });
    assert.equal(res.urgentWeekCount, 0);
    assert.equal(res.urgentDraftApp, null);
    assert.equal(res.urgentDraftDays, null);
  });
});
