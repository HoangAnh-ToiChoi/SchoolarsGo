import test from 'node:test';
import assert from 'node:assert/strict';

import { CHAT_COUNTER_FROM, CHAT_MAX_LENGTH, CHAT_WARN_LENGTH } from '~/pages/chat/constants';
import { getLengthCounter } from '~/pages/chat/helpers/getLengthCounter';

test('các mốc đúng yêu cầu: hiện từ 1.000, cảnh báo từ 1.800, chặn ở 2.000', () => {
  assert.deepEqual([CHAT_COUNTER_FROM, CHAT_WARN_LENGTH, CHAT_MAX_LENGTH], [1000, 1800, 2000]);
});

test('còn xa giới hạn → không hiện bộ đếm', () => {
  assert.equal(getLengthCounter(0), null);
  assert.equal(getLengthCounter(999), null);
});

test('từ 1.000 → đếm bình thường; từ 1.800 → cảnh báo; chưa tới giới hạn thì chưa nói gì', () => {
  assert.deepEqual(getLengthCounter(1000), { level: 'count', label: '1.000/2.000' });
  assert.deepEqual(getLengthCounter(1799), { level: 'count', label: '1.799/2.000' });
  assert.deepEqual(getLengthCounter(1800), { level: 'warn', label: '1.800/2.000' });
  assert.deepEqual(getLengthCounter(1999), { level: 'warn', label: '1.999/2.000' });
});

test('chạm 2.000 → nói rõ đã tới giới hạn và phần dư không được nhận', () => {
  const counter = getLengthCounter(2000);
  assert.equal(counter.level, 'full');
  assert.equal(counter.label, '2.000/2.000');
  assert.match(counter.note, /2\.000 ký tự/);
  assert.match(counter.note, /không được nhận/);
});
