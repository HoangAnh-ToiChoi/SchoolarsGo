import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { summarizeEligibility } from '~/pages/scholarshipDetail/helpers';

describe('summarizeEligibility', () => {
  it('trả 0/0 khi rỗng hoặc không hợp lệ', () => {
    assert.deepEqual(summarizeEligibility(null), { met: 0, total: 0 });
    assert.deepEqual(summarizeEligibility([]), { met: 0, total: 0 });
  });

  it('đếm số tiêu chí đạt (status === "pass") trên tổng tiêu chí có yêu cầu', () => {
    const checks = [
      { criterion: 'gpa', status: 'pass' },
      { criterion: 'ielts', status: 'fail' },
      { criterion: 'degree', status: 'pass' },
      { criterion: 'maxAge', status: 'unknown' },
      { criterion: 'nationality', status: 'not_required' },
    ];
    assert.deepEqual(summarizeEligibility(checks), { met: 2, total: 4 });
  });
});
