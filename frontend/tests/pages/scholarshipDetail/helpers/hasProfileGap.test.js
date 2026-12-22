import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { hasProfileGap } from '~/pages/scholarshipDetail/helpers/hasProfileGap.js';

describe('hasProfileGap', () => {
  it('chưa rõ vì hồ sơ thiếu (have null, need có) thì true', () => {
    assert.equal(hasProfileGap([{ criterion: 'gpa', status: 'unknown', need: '3.0/4', have: null }]), true);
  });

  it('chưa rõ vì học bổng không ghi yêu cầu thì false', () => {
    assert.equal(hasProfileGap([{ criterion: 'nationality', status: 'unknown', need: null, have: null }]), false);
  });

  it('đạt / thiếu hoặc không có dữ liệu thì false', () => {
    assert.equal(hasProfileGap([{ criterion: 'gpa', status: 'fail', need: '3.5/4', have: '3.4/4' }]), false);
    assert.equal(hasProfileGap(), false);
  });
});
