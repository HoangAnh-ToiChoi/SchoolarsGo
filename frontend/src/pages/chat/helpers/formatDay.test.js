import test from 'node:test';
import assert from 'node:assert/strict';

import { formatDay } from '~/pages/chat/helpers/formatDay';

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
