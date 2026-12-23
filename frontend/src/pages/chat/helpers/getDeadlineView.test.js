import test from 'node:test';
import assert from 'node:assert/strict';

import { getDeadlineView } from '~/pages/chat/helpers/getDeadlineView';

const TODAY = '2026-12-23';
const scholarship = (date, note = '') => ({ date, kind: 'scholarship', appliesTo: '', note });
const admission = (date) => ({ date, kind: 'admission', appliesTo: '', note: '' });

test('học bổng còn mở → hiện mọi mốc, ghi rõ hạn học bổng hay hạn trường', () => {
  const view = getDeadlineView({
    deadlineState: 'open',
    checkedAt: '2026-12-23',
    deadlines: [
      { date: '2027-01-15', kind: 'admission', appliesTo: 'Thạc sĩ', note: '' },
      { date: '2027-02-01', kind: 'scholarship', appliesTo: '', note: '' },
      { date: null, kind: 'scholarship', appliesTo: '', note: 'khoảng tháng 3' },
    ],
  }, TODAY);

  assert.equal(view.label, 'Còn nhận hồ sơ');
  assert.deepEqual(view.lines, [
    '15/01/2027 (hạn nộp đơn vào trường, Thạc sĩ)',
    '01/02/2027 (hạn học bổng)',
    'khoảng tháng 3 (hạn học bổng)',
  ]);
  assert.equal(view.checkedText, 'Đã kiểm tra hạn ngày 23/12/2026');
});

test('chưa rõ hạn → vẫn báo, không để trống', () => {
  assert.deepEqual(getDeadlineView({ deadlineState: 'unknown', deadlines: [], checkedAt: null }, TODAY), {
    label: 'Chưa rõ hạn nộp, xem trang chính thức',
    lines: [],
    warning: null,
    checkedText: null,
  });
});

test('cẩm nang hoặc chatbot bản cũ không gửi hạn → không hiện', () => {
  assert.equal(getDeadlineView({ kind: 'handbook' }, TODAY), null);
  assert.equal(getDeadlineView({ deadlineState: 'lạ' }, TODAY), null);
  assert.equal(getDeadlineView(null, TODAY), null);
});

test('mở lại hội thoại cũ sau hạn → thẻ chuyển sang đã hết hạn, không còn ghi "Còn nhận hồ sơ"', () => {
  const source = { deadlineState: 'open', deadlines: [scholarship('2027-01-15')], checkedAt: '2026-12-23' };
  assert.equal(getDeadlineView(source, '2027-01-15').label, 'Còn nhận hồ sơ');

  const later = getDeadlineView(source, '2027-01-16');
  assert.equal(later.label, 'Đã hết hạn nộp');
  assert.deepEqual(later.lines, ['15/01/2027 (hạn học bổng), đã qua']);
});

test('mốc có ngày đã qua hết mà còn đợt chưa rõ ngày → không ghi còn nhận, cũng không kết luận đã đóng', () => {
  const source = { deadlineState: 'open', deadlines: [scholarship('2026-10-01'), scholarship(null, 'đợt 2 khoảng tháng 3')] };
  assert.equal(getDeadlineView(source, TODAY).label, 'Đã qua hạn gần nhất, chưa rõ đợt sau');
  assert.equal(getDeadlineView(source, '2026-10-01').label, 'Còn nhận hồ sơ');
});

test('chỉ có mốc chưa rõ ngày → giữ tình trạng chatbot gửi', () => {
  const source = { deadlineState: 'open', deadlines: [scholarship(null, 'quanh năm')] };
  assert.equal(getDeadlineView(source, TODAY).label, 'Còn nhận hồ sơ');
});

test('backend bớt mốc vì quá nhiều → ghi rõ còn mấy mốc, và không kết luận đã đóng khi các mốc hiện ra đã qua', () => {
  const source = { deadlineState: 'open', deadlines: [scholarship('2027-01-15')], hiddenDeadlines: 2 };
  assert.deepEqual(getDeadlineView(source, TODAY).lines, ['15/01/2027 (hạn học bổng)', 'Còn 2 mốc khác, xem trang chính thức']);
  assert.equal(getDeadlineView(source, TODAY).label, 'Còn nhận hồ sơ');
  assert.equal(getDeadlineView(source, '2027-01-16').label, 'Đã qua hạn gần nhất, chưa rõ đợt sau');
});

test('hạn học bổng còn mà hạn trường đã qua hết → có cảnh báo', () => {
  const deadlines = [admission('2026-12-01'), scholarship('2027-03-01')];
  assert.match(getDeadlineView({ deadlineState: 'open', deadlines }, TODAY).warning, /Hạn nộp đơn vào trường đã qua/);
  assert.equal(getDeadlineView({ deadlineState: 'open', deadlines: [admission('2027-01-15'), ...deadlines] }, TODAY).warning, null);
});

test('mốc có ngày kèm ghi chú → giữ ghi chú', () => {
  const view = getDeadlineView({ deadlineState: 'open', deadlines: [scholarship('2027-01-15', '12:00 giờ Anh')] }, TODAY);
  assert.deepEqual(view.lines, ['15/01/2027 (hạn học bổng, 12:00 giờ Anh)']);
});
