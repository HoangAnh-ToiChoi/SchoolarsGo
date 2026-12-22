import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { summarizeEligibility } from '~/pages/scholarshipDetail/helpers';

describe('summarizeEligibility', () => {
  it('trả 0/0 khi rỗng hoặc không hợp lệ', () => {
    assert.deepEqual(summarizeEligibility(null), { met: 0, total: 0 });
    assert.deepEqual(summarizeEligibility([]), { met: 0, total: 0 });
  });

  it('đếm số tiêu chí đạt trên tổng tiêu chí có yêu cầu', () => {
    const checks = [
      { criterion: 'gpa', status: 'met' },
      { criterion: 'ielts', status: 'unmet' },
      { criterion: 'degree', status: 'met' },
      { criterion: 'age', status: 'unknown' },
      { criterion: 'nationality', status: 'not_required' },
    ];
    assert.deepEqual(summarizeEligibility(checks), { met: 2, total: 4 });
  });
});
