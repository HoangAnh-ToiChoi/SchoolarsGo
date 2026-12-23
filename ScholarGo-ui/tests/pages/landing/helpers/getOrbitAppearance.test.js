import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getOrbitAppearance } from '~/pages/landing/helpers/getOrbitAppearance.js';

const size = { stage: { width: 600, height: 600 }, figure: { width: 400, height: 400 } };

describe('getOrbitAppearance', () => {
  it('thẻ phía trước to và rõ hơn thẻ phía sau', () => {
    const front = getOrbitAppearance({ x: 0.45, y: 0.4, depth: 1 }, size);
    const back = getOrbitAppearance({ x: 0.45, y: 0.4, depth: -1 }, size);
    assert.equal(front.front, true);
    assert.equal(back.front, false);
    assert.ok(front.scale > back.scale);
    assert.ok(front.blur < back.blur);
  });

  it('đổi vị trí từ phần khung cảnh ra px', () => {
    const a = getOrbitAppearance({ x: 0.5, y: -0.25, depth: 0 }, size);
    assert.equal(a.x, 300);
    assert.equal(a.y, -150);
  });
});
