import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { toProfilePayload } from '~/pages/profile/helpers/toProfilePayload.js';

describe('toProfilePayload', () => {
  it('xóa quốc tịch / năm sinh thì gửi null', () => {
    assert.deepEqual(toProfilePayload({ nationality: '', birth_year: '' }), { nationality: null, birth_year: null });
  });

  it('xóa ô GPA hoặc chọn lại "Chọn bậc học" thì gửi null (không gửi chuỗi rỗng)', () => {
    assert.deepEqual(toProfilePayload({ gpa: '', target_degree: '' }), { gpa: null, target_degree: null });
  });

  it('giá trị đã chọn và trường khác giữ nguyên', () => {
    const form = { nationality: 'VN', birth_year: '2002', bio: '' };

    assert.deepEqual(toProfilePayload(form), form);
  });
});
