import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatCount,
  formatDay,
  formatDuration,
  formatUsd,
  isCount,
  isMeasured,
  pickLabel,
  toCountText,
  toDurationText,
} from '~/pages/chat/helpers/formatMetric';

test('isMeasured: chỉ số hữu hạn không âm; 0 là số đo thật', () => {
  [0, 0.1, 12, 2901.5].forEach((value) => assert.equal(isMeasured(value), true));
  [null, undefined, '12', NaN, Infinity, -1, {}, []].forEach((value) => assert.equal(isMeasured(value), false));
});

test('isCount: chỉ số nguyên không âm; số lẻ là dữ liệu hỏng, không được làm tròn thành số đếm', () => {
  [0, 4, 2140].forEach((value) => assert.equal(isCount(value), true));
  [4.5, 0.1, -1, null, undefined, '4', NaN, Infinity, [4]].forEach((value) => assert.equal(isCount(value), false));
});

test('formatDuration: dưới 1 giây ghi ms, từ 1 giây ghi giây hai chữ số thập phân', () => {
  assert.equal(formatDuration(612.4), '612 ms');
  assert.equal(formatDuration(18.2), '18 ms');
  assert.equal(formatDuration(1904.3), '1,90 s');
  assert.equal(formatDuration(2901.5), '2,90 s');
  assert.equal(formatDuration(125300), '125,30 s');
});

test('formatDuration: bước rất nhanh không bị làm tròn thành 0', () => {
  assert.equal(formatDuration(0.1), '0,1 ms');
  assert.equal(formatDuration(3.12), '3,1 ms');
  assert.equal(formatDuration(0.04), '< 0,1 ms');
  assert.equal(formatDuration(0), '0 ms');
});

test('formatDuration: ranh giới làm tròn không ra "10,0 ms" hay "1.000 ms"', () => {
  assert.equal(formatDuration(9.94), '9,9 ms');
  assert.equal(formatDuration(9.96), '10 ms');
  assert.equal(formatDuration(999.4), '999 ms');
  assert.equal(formatDuration(999.6), '1,00 s');
});

test('formatDuration brief: giây lấy một chữ số thập phân, ms giữ nguyên', () => {
  assert.equal(formatDuration(3120, { brief: true }), '3,1 s');
  assert.equal(formatDuration(85, { brief: true }), '85 ms');
});

test('formatCount: ngăn nghìn kiểu Việt Nam', () => {
  assert.equal(formatCount(0), '0');
  assert.equal(formatCount(186), '186');
  assert.equal(formatCount(2140), '2.140');
});

test('formatUsd: ba chữ số có nghĩa, chi phí rất nhỏ vẫn đọc được', () => {
  assert.equal(formatUsd(0.00083826), '0,000838 USD');
  assert.equal(formatUsd(0.0000001), '0,0000001 USD');
  assert.equal(formatUsd(0.0125), '0,0125 USD');
  assert.equal(formatUsd(0), '0 USD');
});

test('formatDay: ngày lịch yyyy-MM-dd → dd/MM/yyyy, không lệch ngày theo múi giờ của máy', () => {
  assert.equal(formatDay('2026-12-22'), '22/12/2026');
  assert.equal(formatDay('2026-01-01'), '01/01/2026');
});

test('formatDay: sai dạng, ngày không có thật hoặc không phải chuỗi → null, không in nguyên văn', () => {
  ['2026-02-30', '2026-13-01', '22/12/2026', '2026-12-22T10:00:00Z', '2026-12-22<b>', '', 'hôm qua'].forEach((value) => {
    assert.equal(formatDay(value), null);
  });
  [null, undefined, 20261222, new Date('2026-12-22'), {}].forEach((value) => assert.equal(formatDay(value), null));
});

test('toDurationText, toCountText: có số thì định dạng, không có thì "chưa đo được"; số 0 thật vẫn là 0', () => {
  assert.equal(toDurationText(612.4), '612 ms');
  assert.equal(toDurationText(0), '0 ms');
  assert.equal(toCountText(2140), '2.140');
  assert.equal(toCountText(0), '0');
  [null, undefined, '612', NaN, -3].forEach((value) => assert.equal(toDurationText(value), 'chưa đo được'));
  [null, undefined, '4', 4.5, -1].forEach((value) => assert.equal(toCountText(value), 'chưa đo được'));
});

test('pickLabel: chỉ khóa có trong bảng nhãn; giá trị lạ hoặc trùng thuộc tính có sẵn của object → chữ thay thế', () => {
  const labels = { ai: 'Trợ lý AI', basic: 'Chế độ cơ bản' };

  assert.equal(pickLabel(labels, 'ai'), 'Trợ lý AI');
  ['turbo', 'constructor', 'toString', '__proto__', '', null, undefined, 3, {}].forEach((key) => {
    assert.equal(pickLabel(labels, key), 'chưa rõ');
  });
  assert.equal(pickLabel(labels, 'turbo', 'khác'), 'khác');
  assert.equal(pickLabel(labels, 'basic', 'khác'), 'Chế độ cơ bản');
});
