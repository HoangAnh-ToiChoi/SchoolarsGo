import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildStatCards } from '~/pages/dashboard/helpers/buildStatCards.js';

const SUMMARY = {
  total_users: 120, new_users_this_week: 9, total_scholarships: 84, open_scholarships: 61,
  total_applications: 42, new_applications_this_week: 0, signed_in_users: 7, active_sessions: 11,
};

describe('buildStatCards', () => {
  it('dựng đủ 4 ô số, ghi chú lấy từ số liệu tuần này', () => {
    assert.deepEqual(buildStatCards(SUMMARY), [
      { label: 'Người dùng', value: 120, note: '+9 người tuần này' },
      { label: 'Học bổng còn hạn', value: 61, note: 'Trên 84 học bổng đang hiện' },
      { label: 'Đơn ứng tuyển', value: 42, note: 'Chưa có đơn mới tuần này' },
      { label: 'Đang đăng nhập', value: 7, note: '11 phiên trên các thiết bị' },
    ]);
  });
});
