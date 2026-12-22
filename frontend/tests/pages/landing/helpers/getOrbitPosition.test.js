import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getOrbitPosition } from '~/pages/landing/helpers/getOrbitPosition.js';

const orbit = { phase: 0, direction: 1, period: 10, radiusX: 0.4, radiusY: 0.2, tiltRad: 0 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

describe('getOrbitPosition', () => {
  it('t = 0 nằm ở mép phải, ngang tầm nhân vật', () => {
    const p = getOrbitPosition(orbit, 0);
    close(p.x, 0.4);
    close(p.y, 0);
    close(p.depth, 0);
  });

  it('sau 1/4 chu kỳ thì ra phía trước nhân vật', () => {
    const p = getOrbitPosition(orbit, 2.5);
    close(p.x, 0);
    close(p.y, 0.2);
    close(p.depth, 1);
  });

  it('hết một chu kỳ thì quay về chỗ cũ', () => {
    const a = getOrbitPosition(orbit, 0);
    const b = getOrbitPosition(orbit, 10);
    close(a.x, b.x);
    close(a.y, b.y);
  });
});
