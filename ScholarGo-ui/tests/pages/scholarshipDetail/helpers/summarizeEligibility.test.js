import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { summarizeEligibility } from '~/pages/scholarshipDetail/helpers';

describe('summarizeEligibility', () => {
  it('trả 0/0 khi rỗng hoặc không hợp lệ', () => {
    assert.deepEqual(summarizeEligibility(null), { met: 0, total: 0 });
    assert.deepEqual(summarizeEligibility([]), { met: 0, total: 0 });
  });

  it('đếm số tiêu chí đạt trên tổng tiêu chí học bổng có yêu cầu, kể cả tiêu chí hồ sơ còn thiếu', () => {
    const checks = [
      { criterion: 'degree', status: 'pass', need: 'Thạc sĩ', have: 'Thạc sĩ' },
      { criterion: 'gpa', status: 'pass', need: '3.0/4', have: '3.8/4' },
      { criterion: 'ielts', status: 'fail', need: '6.5', have: '6.0' },
      { criterion: 'nationality', status: 'unknown', need: null, have: 'VN' },
      { criterion: 'maxAge', status: 'unknown', need: 'Tối đa 35 tuổi', have: null },
    ];
    assert.deepEqual(summarizeEligibility(checks), { met: 2, total: 4 });
  });

  it('đạt mọi yêu cầu học bổng có ghi thì X = Y dù API trả "unknown" cho tiêu chí không yêu cầu', () => {
    const checks = [
      { criterion: 'degree', status: 'pass', need: 'Thạc sĩ', have: 'Thạc sĩ' },
      { criterion: 'gpa', status: 'pass', need: '3.0/4', have: '3.8/4' },
      { criterion: 'ielts', status: 'unknown', need: null, have: '8.0' },
      { criterion: 'nationality', status: 'unknown', need: null, have: 'VN' },
      { criterion: 'maxAge', status: 'unknown', need: null, have: null },
    ];
    assert.deepEqual(summarizeEligibility(checks), { met: 2, total: 2 });
  });

  it('học bổng không ghi yêu cầu nào → 0/0 (giao diện ẩn bộ đếm)', () => {
    const checks = [{ criterion: 'gpa', status: 'unknown', need: null, have: '3.8/4' }];
    assert.deepEqual(summarizeEligibility(checks), { met: 0, total: 0 });
  });
});
