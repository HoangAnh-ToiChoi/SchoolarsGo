import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildAdminStatsCards } from '~/pages/admin/dashboard/helpers/buildAdminStatsCards.js';

describe('buildAdminStatsCards', () => {
  it('dựng đủ 4 thẻ số từ dữ liệu thật của /admin/stats và đánh dấu thẻ nhấn cuối', () => {
    const cards = buildAdminStatsCards({
      totalUsers: 120,
      newUsersThisWeek: 9,
      totalScholarships: 84,
      activeScholarships: 61,
      totalApplications: 42,
      applicationsByStatus: { submitted: 15, accepted: 4 },
    });

    assert.equal(cards.length, 4);
    assert.deepEqual(cards[0], { key: 'users', label: 'Người dùng', value: 120, note: '+9 tuần này', accent: false });
    assert.deepEqual(cards[1], { key: 'activeScholarships', label: 'Học bổng đang mở', value: 61, note: 'Trên tổng 84 học bổng', accent: false });
    assert.deepEqual(cards[2], { key: 'applications', label: 'Đơn ứng tuyển', value: 42, note: '15 đơn đã nộp', accent: false });
    assert.deepEqual(cards[3], { key: 'accepted', label: 'Đơn được nhận', value: 4, note: 'Tổng số hồ sơ trúng tuyển', accent: true });
  });

  it('xử lý an toàn khi stats rỗng', () => {
    const cards = buildAdminStatsCards(null);
    assert.equal(cards[0].value, '—');
    assert.equal(cards[0].note, 'Chưa có đăng ký mới tuần này');
    assert.equal(cards[3].value, 0);
  });
});
