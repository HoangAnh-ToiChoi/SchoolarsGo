import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatProfileSummary } from '~/pages/recommend/helpers';

describe('formatProfileSummary', () => {
  it('trả chuỗi rỗng khi thiếu hồ sơ hoặc không có trường nào', () => {
    assert.equal(formatProfileSummary(null), '');
    assert.equal(formatProfileSummary({}), '');
  });

  it('ghép các trường thật thành dòng tóm tắt chuẩn tiếng Việt', () => {
    const summary = formatProfileSummary({
      major: 'Khoa học máy tính',
      gpa: 3.85,
      english_level: 'IELTS 7.0',
      target_countries: ['Japan', 'Australia'],
      degree_level: 'Master',
    });
    assert.equal(
      summary,
      'Dựa trên hồ sơ: Khoa học máy tính · GPA 3.85 · IELTS 7.0 · muốn đi Nhật Bản, Úc · Thạc sĩ'
    );
  });
});
