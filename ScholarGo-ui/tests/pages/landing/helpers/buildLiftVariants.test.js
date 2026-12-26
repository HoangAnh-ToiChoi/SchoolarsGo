import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { SCREEN_MOTION } from '~/pages/landing/constants/index.js';
import { buildLiftVariants } from '~/pages/landing/helpers/buildLiftVariants.js';

const getY = (transform) => Number(transform.match(/translate3d\(0px, (-?[\d.]+)px/)[1]);
const build = (options) => buildLiftVariants({ order: 0, viewportHeight: 800, reduceMotion: false, ...options });

describe('buildLiftVariants', () => {
  it('đi xuống thì bay lên, đi ngược thì chìm xuống; màn mới vào từ phía ngược lại', () => {
    const v = build();
    assert.ok(getY(v.exitUp.transform) <= -400);
    assert.ok(getY(v.exitDown.transform) >= 400);
    assert.ok(getY(v.enterUp.transform[0]) > 0);
    assert.ok(getY(v.enterDown.transform[0]) < 0);
    assert.equal(getY(v.enterUp.transform[1]), 0);
  });

  it('mảng sau bay trễ hơn và xa hơn mảng trước', () => {
    const first = build();
    const later = build({ order: 2 });
    assert.ok(later.exitUp.transition.transform.delay > first.exitUp.transition.transform.delay);
    assert.ok(getY(later.exitUp.transform) < getY(first.exitUp.transform));
  });

  it('có đủ biến thể cho mọi trạng thái của màn', () => {
    const names = Object.values(SCREEN_MOTION).sort();
    assert.deepEqual(Object.keys(build()).sort(), names);
    assert.deepEqual(Object.keys(build({ reduceMotion: true })).sort(), names);
  });

  it('giảm chuyển động thì chỉ mờ, không dịch chuyển', () => {
    const v = build({ order: 1, reduceMotion: true });
    assert.equal(v.exitUp.transform, undefined);
    assert.equal(v.exitUp.opacity, 0);
  });
});
