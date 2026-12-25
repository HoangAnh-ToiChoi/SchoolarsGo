import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { GOAL_COUNTRY_OPTIONS } from '~/pages/profile/constants/goalOptions.js';
import { findOption } from '~/pages/profile/helpers/findOption.js';

describe('findOption', () => {
  it('nhận tên chuẩn, nhãn tiếng Việt và cách gõ khác', () => {
    for (const typed of ['Japan', 'nhat ban', 'Nhật']) {
      assert.equal(findOption(GOAL_COUNTRY_OPTIONS, typed)?.value, 'Japan');
    }
  });

  it('phải trùng cả tên; trống hoặc không nhận ra → null', () => {
    for (const typed of ['Nh', 'Atlantis', '', null]) {
      assert.equal(findOption(GOAL_COUNTRY_OPTIONS, typed), null);
    }
  });

  it('mục không có aliases vẫn tìm được', () => {
    const option = { value: 'Master', label: 'Thạc sĩ' };
    assert.equal(findOption([option], 'thac si'), option);
  });
});
