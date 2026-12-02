import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getProfileCompletion, PROFILE_COMPLETION_FIELDS } from './profileCompletion.js';

const fullProfile = { gpa: 3.5, english_level: 'IELTS 7', target_country: 'UK', target_major: 'CS', target_degree: 'Master' };

describe('getProfileCompletion', () => {
  it('đủ 5 trường thì 100% và không thiếu gì', () => {
    assert.deepEqual(getProfileCompletion(fullProfile), { percent: 100, missingLabels: [] });
  });

  it('hồ sơ rỗng hoặc chưa tải thì 0% và liệt kê đủ mục theo thứ tự', () => {
    const empty = getProfileCompletion(undefined);
    assert.equal(empty.percent, 0);
    assert.deepEqual(empty.missingLabels, PROFILE_COMPLETION_FIELDS.map(({ label }) => label));
  });

  it('GPA 0 tính là đã điền; khoảng trắng là chưa điền; trường ngoài danh sách không tính', () => {
    const res = getProfileCompletion({ ...fullProfile, gpa: 0, target_major: '   ', bio: 'x', nationality: 'VN' });
    assert.equal(res.percent, 80);
    assert.deepEqual(res.missingLabels, ['ngành học']);
  });

  it('làm tròn: 3/5 là 60%', () => {
    assert.equal(getProfileCompletion({ gpa: 3.4, english_level: 'IELTS 6.5', target_degree: 'Master' }).percent, 60);
  });
});
