import test from 'node:test';
import assert from 'node:assert/strict';

import { getDeadlineView } from '~/pages/chat/helpers/getDeadlineView';

test('học bổng còn mở → hiện mọi mốc, ghi rõ hạn học bổng hay hạn trường', () => {
  const view = getDeadlineView({
    deadlineState: 'open',
    checkedAt: '2026-12-23',
    deadlines: [
      { date: '2027-01-15', kind: 'admission', appliesTo: 'Thạc sĩ', note: '' },
      { date: '2027-02-01', kind: 'scholarship', appliesTo: '', note: '' },
      { date: null, kind: 'scholarship', appliesTo: '', note: 'khoảng tháng 3' },
    ],
  });

  assert.equal(view.label, 'Còn nhận hồ sơ');
  assert.deepEqual(view.lines, [
    '15/01/2027 (hạn nộp đơn vào trường, Thạc sĩ)',
    '01/02/2027 (hạn học bổng)',
    'khoảng tháng 3 (hạn học bổng)',
  ]);
  assert.equal(view.checkedText, 'Đã kiểm tra hạn ngày 23/12/2026');
});

test('chưa rõ hạn → vẫn báo, không để trống', () => {
  assert.deepEqual(getDeadlineView({ deadlineState: 'unknown', deadlines: [], checkedAt: null }), {
    label: 'Chưa rõ hạn nộp, xem trang chính thức',
    lines: [],
    checkedText: null,
  });
});

test('cẩm nang hoặc chatbot bản cũ không gửi hạn → không hiện', () => {
  assert.equal(getDeadlineView({ kind: 'handbook' }), null);
  assert.equal(getDeadlineView({ deadlineState: 'lạ' }), null);
  assert.equal(getDeadlineView(null), null);
});
