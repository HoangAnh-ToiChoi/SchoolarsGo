import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getNotificationView } from './getNotificationView.js';

const scholarship = { id: 's1', slug: 'mext', title: 'MEXT', deadline: '2027-01-15' };
const alert = { id: 'a1', filters: { degree: 'Master', country: 'Japan' } };

describe('getNotificationView', () => {
  it('học bổng mới: câu theo bộ lọc, mở trang chi tiết', () => {
    assert.deepEqual(getNotificationView({ type: 'new_match', scholarship, alert, application_id: null, days_left: 44 }), {
      tone: 'brand',
      to: '/scholarships/mext',
      strong: '',
      text: "Học bổng mới khớp 'Thạc sĩ · Nhật Bản'",
      note: 'MEXT · hạn 15/01/2027',
    });
  });

  it('theo dõi đã xóa hoặc hạn nộp null không vỡ', () => {
    const item = { type: 'new_match', scholarship: { ...scholarship, deadline: null }, alert: null, days_left: null };
    const view = getNotificationView(item);

    assert.equal(view.text, 'Học bổng mới khớp theo dõi của bạn');
    assert.equal(view.note, 'MEXT · chưa công bố hạn nộp');
  });

  it('nhắc hạn: giữ câu cũ, kể cả khi thiếu type', () => {
    const saved = getNotificationView({ scholarship, application_id: null, days_left: 7 });
    assert.deepEqual(saved, {
      tone: 'urgent',
      to: '/scholarships/mext',
      strong: 'MEXT',
      text: 'còn 7 ngày là hết hạn',
      note: 'Học bổng đã lưu · hạn 15/01/2027',
    });

    const draft = getNotificationView({ type: 'deadline', scholarship, application_id: 'd1', days_left: 0 });
    assert.equal(draft.to, '/applications/d1');
    assert.equal(draft.text, 'hết hạn hôm nay');
    assert.equal(draft.note, 'Đơn đang chuẩn bị · hạn 15/01/2027');
  });
});
