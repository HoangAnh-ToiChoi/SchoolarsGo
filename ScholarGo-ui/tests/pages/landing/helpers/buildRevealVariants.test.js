import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { SCREEN_MOTION } from '~/pages/landing/constants/index.js';
import { buildRevealVariants } from '~/pages/landing/helpers/buildRevealVariants.js';

const build = (options) => buildRevealVariants({ after: 0, step: 0, reduceMotion: false, ...options });

describe('buildRevealVariants', () => {
  it('có đủ biến thể cho mọi trạng thái của màn', () => {
    const names = Object.values(SCREEN_MOTION).sort();
    assert.deepEqual(Object.keys(build()).sort(), names);
    assert.deepEqual(Object.keys(build({ reduceMotion: true })).sort(), names);
  });

  it('chi tiết sau hiện trễ hơn chi tiết trước, và chờ mảng cha vào trước', () => {
    const delayOf = (options) => build(options).enterUp.transition.delay;
    assert.ok(delayOf({ step: 1 }) > delayOf({ step: 0 }));
    assert.ok(delayOf({ after: 1 }) > delayOf({ after: 0 }));
  });

  it('lúc màn bay đi thì chi tiết đứng yên trong mảng cha', () => {
    const v = build();
    assert.deepEqual(v.exitUp, { opacity: 1 });
    assert.deepEqual(v.exitDown, { opacity: 1 });
  });

  it('giảm chuyển động thì hiện sẵn, không dịch chuyển', () => {
    const v = build({ reduceMotion: true });
    assert.deepEqual(v.hidden, { opacity: 1 });
    assert.deepEqual(v.enterUp, { opacity: 1 });
  });
});
