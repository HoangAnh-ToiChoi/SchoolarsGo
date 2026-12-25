import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { liftDirection, stepIndex } from '~/pages/landing/helpers/stepIndex.js';

describe('stepIndex', () => {
  it('đi tới / lùi một màn', () => {
    assert.equal(stepIndex(2, 1, 6), 3);
    assert.equal(stepIndex(2, -1, 6), 1);
  });

  it('không vượt màn đầu và màn cuối', () => {
    assert.equal(stepIndex(0, -1, 6), 0);
    assert.equal(stepIndex(5, 1, 6), 5);
  });
});

describe('liftDirection', () => {
  it('đi xuống là 1, đi ngược là -1', () => {
    assert.equal(liftDirection(1, 2), 1);
    assert.equal(liftDirection(3, 0), -1);
  });
});
