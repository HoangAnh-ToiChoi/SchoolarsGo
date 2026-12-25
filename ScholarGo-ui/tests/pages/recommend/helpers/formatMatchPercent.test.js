import test from 'node:test';
import assert from 'node:assert/strict';

import { formatGapList, formatMatchPercent } from '~/pages/recommend/helpers/formatMatchPercent.js';

test('quy đổi điểm hợp lệ sang phần trăm và tông màu đúng ngưỡng', () => {
  assert.deepEqual(formatMatchPercent(0.846), { percent: 85, tone: 'open' });
  assert.deepEqual(formatMatchPercent(0.7), { percent: 70, tone: 'open' });
  assert.deepEqual(formatMatchPercent(0.55), { percent: 55, tone: 'soon' });
  assert.deepEqual(formatMatchPercent(0.39), { percent: 39, tone: 'neutral' });
});

test('kẹp biên ngoài 0..1 và xử lý giá trị không phải số', () => {
  assert.deepEqual(formatMatchPercent(1.5), { percent: 100, tone: 'open' });
  assert.deepEqual(formatMatchPercent(-0.2), { percent: 0, tone: 'neutral' });
  assert.deepEqual(formatMatchPercent(undefined), { percent: 0, tone: 'neutral' });
});

test('formatGapList nối nhãn tiếng Việt và giữ nguyên khóa lạ', () => {
  assert.equal(formatGapList(['gpa', 'unknown'], { gpa: 'GPA' }), 'GPA, unknown');
  assert.equal(formatGapList([], { gpa: 'GPA' }), '');
});
