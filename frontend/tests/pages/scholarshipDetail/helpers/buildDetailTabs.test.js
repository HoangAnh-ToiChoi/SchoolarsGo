import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildDetailTabs, ELIGIBILITY_TAB } from '~/pages/scholarshipDetail/helpers/buildDetailTabs.js';

describe('buildDetailTabs', () => {
  it('chèn tab "Bạn có đủ điều kiện?" ngay kế bên "Tổng quan" và giữ nguyên thứ tự các mục sau', () => {
    const sections = [
      { id: 'overview', title: 'Tổng quan', text: 'Mô tả' },
      { id: 'benefits', title: 'Quyền lợi', items: ['Miễn học phí'] },
      { id: 'documents', title: 'Hồ sơ cần nộp', items: ['CV'] },
    ];

    const tabs = buildDetailTabs(sections);
    assert.deepEqual(
      tabs.map((t) => t.id),
      ['overview', ELIGIBILITY_TAB.id, 'benefits', 'documents'],
    );
    assert.equal(tabs[1].title, 'Bạn có đủ điều kiện?');
    assert.equal(tabs[1].kind, 'eligibility');
  });

  it('đặt tab "Bạn có đủ điều kiện?" lên đầu khi học bổng không có mục Tổng quan', () => {
    const sections = [{ id: 'benefits', title: 'Quyền lợi', items: ['Trợ cấp'] }];
    const tabs = buildDetailTabs(sections);
    assert.deepEqual(
      tabs.map((t) => t.id),
      [ELIGIBILITY_TAB.id, 'benefits'],
    );
  });

  it('vẫn trả về tab "Bạn có đủ điều kiện?" khi danh sách mục rỗng', () => {
    assert.deepEqual(buildDetailTabs([]), [ELIGIBILITY_TAB]);
    assert.deepEqual(buildDetailTabs(), [ELIGIBILITY_TAB]);
  });
});
