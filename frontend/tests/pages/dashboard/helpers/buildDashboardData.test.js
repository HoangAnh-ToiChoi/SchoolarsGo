import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildDashboardData } from '~/pages/dashboard/helpers/buildDashboardData.js';
import { toPage, toPayload } from '~/utils/apiPayload';

// Response axios đúng dạng backend trả: { data: { success, data, message, meta? } }
const response = (data, meta) => ({ status: 200, data: { success: true, message: 'OK', data, ...(meta && { meta }) } });

describe('buildDashboardData', () => {
  const now = new Date('2026-11-28T00:00:00Z');
  const profileRes = response({ gpa: 3.4, english_level: 'IELTS 6.5', target_degree: 'Master', bio: 'x' });
  const appsRes = response(
    [
      { id: 'a1', status: 'draft', created_at: '2026-11-20' },
      { id: 'a2', status: 'submitted', created_at: '2026-11-25' },
    ],
    { page: 1, limit: 20, total: 37 },
  );
  const savedRes = response([{ id: 's1' }, { id: 's2' }, { id: 's3' }]);
  const scholarshipsRes = response([{ id: 'x', deadline: '2026-12-05' }], { page: 1, limit: 20, total: 1, totalPages: 1 });

  // Đi đúng đường của hook: response thật → toPayload / toPage → builder
  const data = buildDashboardData({
    profile: toPayload(profileRes),
    applicationPage: toPage(appsRes),
    saved: toPayload(savedRes),
    scholarshipPage: toPage(scholarshipsRes),
    now,
  });

  it('% hồ sơ tính trên payload, không phải vỏ response (lỗi cũ: luôn 0%)', () => {
    assert.equal(data.stats.completion, '43%');
  });

  it('tổng số đơn lấy meta.total, không phải độ dài trang hiện tại', () => {
    assert.equal(data.stats.totalApps, 37);
    assert.deepEqual(data.statusCounts, { draft: 1, submitted: 1 });
  });

  it('đếm đã lưu và hạn sắp tới', () => {
    assert.equal(data.stats.savedCount, 3);
    assert.equal(data.stats.upcomingCount, 1);
    assert.equal(data.recentApplications[0].id, 'a2');
  });

  it('chưa có dữ liệu thì về 0, không lỗi', () => {
    const empty = buildDashboardData({ now });
    assert.deepEqual(empty.stats, { totalApps: 0, savedCount: 0, completion: '0%', upcomingCount: 0 });
  });
});
