import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildMonthCells } from '~/pages/landing/helpers/buildMonthCells.js';

describe('buildMonthCells', () => {
  it('chèn ô trống đầu tháng rồi tới các ngày', () => {
    const cells = buildMonthCells({ firstWeekday: 2, days: 30 });
    assert.deepEqual(cells.slice(0, 3), [null, null, 1]);
    assert.equal(cells.at(-1), 30);
    assert.equal(cells.length, 32);
  });

  it('tháng bắt đầu từ thứ Hai thì không có ô trống', () => {
    assert.equal(buildMonthCells({ firstWeekday: 0, days: 31 })[0], 1);
  });
});
