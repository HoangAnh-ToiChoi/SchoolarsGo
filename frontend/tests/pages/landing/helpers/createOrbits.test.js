import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createOrbits } from '~/pages/landing/helpers/createOrbits.js';

describe('createOrbits', () => {
  it('tạo đúng số quỹ đạo', () => {
    assert.equal(createOrbits(7, { seed: 1 }).length, 7);
  });

  it('cùng hạt giống thì cùng kết quả, khác hạt giống thì khác', () => {
    assert.deepEqual(createOrbits(4, { seed: 42 }), createOrbits(4, { seed: 42 }));
    assert.notDeepEqual(createOrbits(4, { seed: 42 }), createOrbits(4, { seed: 7 }));
  });

  it('chiều quay chỉ là 1 hoặc -1, chu kỳ dương', () => {
    for (const orbit of createOrbits(10, { seed: 3, size: 'narrow' })) {
      assert.ok(orbit.direction === 1 || orbit.direction === -1);
      assert.ok(orbit.period > 0);
    }
  });
});
