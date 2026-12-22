import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatRetryAfter } from '~/pages/login/helpers/formatRetryAfter.js';

describe('formatRetryAfter', () => {
  it('dưới 1 phút chỉ hiện giây', () => {
    assert.equal(formatRetryAfter(59), '59 giây');
    assert.equal(formatRetryAfter(0), '0 giây');
  });

  it('tròn phút bỏ phần giây', () => {
    assert.equal(formatRetryAfter(120), '2 phút');
  });

  it('phút kèm giây, giây luôn 2 chữ số', () => {
    assert.equal(formatRetryAfter(125), '2 phút 05 giây');
    assert.equal(formatRetryAfter(600), '10 phút');
  });

  it('số âm hoặc lẻ được làm tròn hợp lý', () => {
    assert.equal(formatRetryAfter(-3), '0 giây');
    assert.equal(formatRetryAfter(59.2), '1 phút');
  });
});
