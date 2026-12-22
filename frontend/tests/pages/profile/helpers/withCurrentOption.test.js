import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { withCurrentOption } from '~/pages/profile/helpers/withCurrentOption.js';

const OPTIONS = [{ value: 'VN', label: 'Việt Nam' }, { value: 'LA', label: 'Lào' }];

describe('withCurrentOption', () => {
  it('giá trị đã lưu nằm trong danh sách hoặc rỗng thì giữ nguyên danh sách', () => {
    assert.equal(withCurrentOption(OPTIONS, 'LA'), OPTIONS);
    assert.equal(withCurrentOption(OPTIONS, ''), OPTIONS);
    assert.equal(withCurrentOption(OPTIONS, null), OPTIONS);
  });

  it('giá trị đã lưu ngoài danh sách được thêm lên đầu để ô chọn hiện đúng', () => {
    assert.deepEqual(withCurrentOption(OPTIONS, 'XK', (code) => `Tên ${code}`), [{ value: 'XK', label: 'Tên XK' }, ...OPTIONS]);
  });
});
