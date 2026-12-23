import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildUpcomingParams } from '~/pages/landing/helpers/buildUpcomingParams.js';

describe('buildUpcomingParams', () => {
  it('cùng một ngày thì tham số không đổi (giữ cache)', () => {
    const morning = buildUpcomingParams(new Date(2027, 4, 10, 8, 0));
    const evening = buildUpcomingParams(new Date(2027, 4, 10, 21, 30));
    assert.deepEqual(morning, evening);
  });

  it('hạn cuối nằm sau hạn đầu và có giới hạn số lượng', () => {
    const params = buildUpcomingParams(new Date(2027, 4, 10));
    assert.ok(new Date(params.deadline_to) > new Date(params.deadline_from));
    assert.ok(params.limit > 0);
  });
});
