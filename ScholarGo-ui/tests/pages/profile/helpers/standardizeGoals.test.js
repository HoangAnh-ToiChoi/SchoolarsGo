import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { standardizeGoals } from '~/pages/profile/helpers/standardizeGoals.js';

describe('standardizeGoals', () => {
  it('đổi giá trị gõ tay sang tên chuẩn', () => {
    const goals = standardizeGoals({ target_country: 'Nhật', target_major: 'CNTT' });
    assert.deepEqual(goals, { target_country: 'Japan', target_major: 'Computer Science' });
  });

  it('bỏ qua ô đã chuẩn, ô không nhận ra và ô gõ tự do', () => {
    const profile = { target_country: 'Japan', target_major: 'Ngành lạ', target_intake: 'Fall 2027' };
    assert.deepEqual(standardizeGoals(profile), {});
  });

  it('chưa có hồ sơ → không đổi gì', () => {
    assert.deepEqual(standardizeGoals(null), {});
  });
});
