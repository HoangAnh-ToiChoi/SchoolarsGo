import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getProfileCompletion } from './getProfileCompletion.js';

describe('getProfileCompletion', () => {
  it('chưa có hồ sơ thì 0%', () => {
    assert.equal(getProfileCompletion(undefined), 0);
  });

  it('đếm trường có giá trị trên 6 trường gợi ý, làm tròn', () => {
    assert.equal(getProfileCompletion({ gpa: 3.2, english_level: 'IELTS 6.5', target_country: 'Japan' }), 50);
    assert.equal(getProfileCompletion({ nationality: 'VN', target_major: '' }), 17);
  });

  it('trường không dùng cho gợi ý không được tính', () => {
    assert.equal(getProfileCompletion({ bio: 'Xin chào', birth_year: 2003 }), 0);
  });
});
