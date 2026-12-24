import test from 'node:test';
import assert from 'node:assert/strict';

import { formatCount, formatDuration, formatUsd, isMeasured } from '~/pages/chat/helpers/formatMetric';

test('isMeasured: chỉ số hữu hạn không âm; 0 là số đo thật', () => {
  [0, 0.1, 12, 2901.5].forEach((value) => assert.equal(isMeasured(value), true));
  [null, undefined, '12', NaN, Infinity, -1, {}, []].forEach((value) => assert.equal(isMeasured(value), false));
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
