import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildLiftVariants } from '~/pages/landing/helpers/buildLiftVariants.js';

describe('buildLiftVariants', () => {
  it('đi xuống thì bay lên khỏi màn, đi ngược thì chìm xuống', () => {
    const down = buildLiftVariants({ order: 0, direction: 1, viewportHeight: 800, reduceMotion: false });
    const up = buildLiftVariants({ order: 0, direction: -1, viewportHeight: 800, reduceMotion: false });
    assert.ok(down.exit.y < -800);
    assert.ok(up.exit.y > 800);
    assert.equal(down.center.y, 0);
  });

  it('mảng sau bay trễ hơn mảng trước', () => {
    const first = buildLiftVariants({ order: 0, direction: 1, viewportHeight: 800, reduceMotion: false });
    const later = buildLiftVariants({ order: 3, direction: 1, viewportHeight: 800, reduceMotion: false });
    assert.ok(later.exit.transition.delay > first.exit.transition.delay);
  });

  it('giảm chuyển động thì chỉ mờ, không dịch chuyển', () => {
    const v = buildLiftVariants({ order: 1, direction: 1, viewportHeight: 800, reduceMotion: true });
    assert.equal(v.exit.y, undefined);
    assert.equal(v.exit.opacity, 0);
  });
});
