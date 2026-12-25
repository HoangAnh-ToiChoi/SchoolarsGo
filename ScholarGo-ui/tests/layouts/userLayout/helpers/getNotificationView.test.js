import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getNotificationView } from '~/layouts/userLayout/helpers/getNotificationView.js';

const scholarship = { id: 's1', slug: 'mext', title: 'MEXT', deadline: '2027-01-15' };
const alert = { id: 'a1', filters: { degree: 'Master', country: 'Japan' } };

describe('getNotificationView', () => {
  it('học bổng mới mức 1: câu theo bộ lọc, mở trang chi tiết, không có lý do mức 2', () => {
    assert.deepEqual(getNotificationView({ type: 'new_match', match_level: 1, scholarship, alert, application_id: null, days_left: 44 }), {
      tone: 'brand',
      to: '/scholarships/mext',
      strong: '',
      text: "Học bổng mới khớp 'Thạc sĩ · Nhật Bản'",
      note: 'MEXT · hạn 15/01/2027',
      reasons: [],
      dismissible: false,
    });
  });

  it('học bổng mới mức 3: "Có thể bạn quan tâm" kèm lý do, có nút "Không quan tâm"', () => {
    const view = getNotificationView({ type: 'new_match', match_level: 3, match_reasons: ['Bạn hay xem học bổng Nhật Bản'], scholarship, alert: null });
    assert.equal(view.text, 'Có thể bạn quan tâm');
    assert.deepEqual(view.reasons, ['Bạn hay xem học bổng Nhật Bản']);
    assert.equal(view.dismissible, true);
  });

  it('học bổng mới mức 2: hiện tiêu đề hợp hồ sơ kèm tối đa 3 lý do đã làm sạch', () => {
    const view = getNotificationView({
      type: 'new_match',
      match_level: 2,
      match_reasons: ['  GPA đạt yêu cầu  ', '', 'Khớp ngành Khoa học máy tính', 'Đúng bậc Thạc sĩ', 'Lý do thứ 4 bị cắt'],
      scholarship,
      alert: null,
      application_id: null,
    });

    assert.equal(view.to, '/scholarships/mext');
    assert.equal(view.text, 'Học bổng mới hợp với hồ sơ của bạn');
    assert.equal(view.note, 'MEXT · hạn 15/01/2027');
    assert.deepEqual(view.reasons, ['GPA đạt yêu cầu', 'Khớp ngành Khoa học máy tính', 'Đúng bậc Thạc sĩ']);
    assert.equal(view.dismissible, true);
  });

  it('theo dõi đã xóa hoặc hạn nộp null hoặc match_reasons null đều không vỡ', () => {
    const item = { type: 'new_match', scholarship: { ...scholarship, deadline: null }, alert: null, days_left: null };
    const view = getNotificationView(item);

    assert.equal(view.text, 'Học bổng mới khớp theo dõi của bạn');
    assert.equal(view.note, 'MEXT · chưa công bố hạn nộp');
    assert.deepEqual(view.reasons, []);

    const level2Empty = getNotificationView({ type: 'new_match', match_level: 2, match_reasons: null, scholarship, alert: null });
    assert.deepEqual(level2Empty.reasons, []);

    const level2Mixed = getNotificationView({
      type: 'new_match',
      match_level: 2,
      match_reasons: [null, 123, { text: 'obj' }, '  Lý do hợp lệ  '],
      scholarship,
      alert: null,
    });
    assert.deepEqual(level2Mixed.reasons, ['Lý do hợp lệ']);
  });

  it('nhắc hạn: giữ câu cũ, kể cả khi thiếu type', () => {
    const saved = getNotificationView({ scholarship, application_id: null, days_left: 7 });
    assert.deepEqual(saved, {
      tone: 'urgent',
      to: '/scholarships/mext',
      strong: 'MEXT',
      text: 'còn 7 ngày là hết hạn',
      note: 'Học bổng đã lưu · hạn 15/01/2027',
      reasons: [],
      dismissible: false,
    });

    const draft = getNotificationView({ type: 'deadline', scholarship, application_id: 'd1', days_left: 0 });
    assert.equal(draft.to, '/applications/d1');
    assert.equal(draft.text, 'hết hạn hôm nay');
    assert.equal(draft.note, 'Đơn đang chuẩn bị · hạn 15/01/2027');
    assert.deepEqual(draft.reasons, []);
  });
});
