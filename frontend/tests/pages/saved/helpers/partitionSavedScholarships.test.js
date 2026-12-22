import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { partitionSavedScholarships } from '~/pages/saved/helpers';

describe('partitionSavedScholarships', () => {
  const today = new Date('2026-12-10T00:00:00Z');

  it('tách đúng học bổng còn hạn, đã hết hạn và đếm số học bổng sắp hết hạn trong 7 ngày', () => {
    const saved = [
      { scholarship: { id: '1', deadline: '2026-12-08' } }, // hết hạn
      { scholarship: { id: '2', deadline: '2026-12-15' } }, // còn 5 ngày (gấp)
      { scholarship: { id: '3', deadline: '2027-01-20' } }, // còn 41 ngày
      { scholarship: { id: '4', deadline: null } },         // chưa công bố -> còn hạn
    ];
    const res = partitionSavedScholarships(saved, today);

    assert.equal(res.total, 4);
    assert.equal(res.active.length, 3);
    assert.equal(res.expired.length, 1);
    assert.equal(res.expired[0].id, '1');
    assert.equal(res.active[0].id, '2');
    assert.equal(res.expiringWeekCount, 1);
  });

  it('trả mảng rỗng khi không có dữ liệu', () => {
    const res = partitionSavedScholarships([], today);
    assert.deepEqual(res, { active: [], expired: [], expiringWeekCount: 0, total: 0 });
  });
});
