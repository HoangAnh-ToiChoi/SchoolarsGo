import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { toScholarshipForm } from '~/pages/admin/scholarships/helpers/toScholarshipForm.js';

describe('toScholarshipForm', () => {
  it('thêm mới thì mọi ô trống', () => {
    const form = toScholarshipForm(null);
    assert.equal(form.title, '');
    assert.equal(form.amount, '');
    assert.equal(Object.keys(form).length, 12);
    assert.equal(form.eligible_nationalities, '');
  });

  it('sửa thì lấy dữ liệu học bổng, cắt giờ khỏi hạn nộp, giữ số tiền 0', () => {
    const form = toScholarshipForm({ id: 1, title: 'A', amount: 0, deadline: '2026-12-31T00:00:00Z', provider: null });
    assert.equal(form.title, 'A');
    assert.equal(form.amount, 0);
    assert.equal(form.deadline, '2026-12-31');
    assert.equal(form.provider, '');
  });

  it('sửa: danh sách quốc tịch thành chữ "VN, LA", tuổi tối đa giữ số; null thì ô trống', () => {
    const filled = toScholarshipForm({ id: 1, eligible_nationalities: ['VN', 'LA'], max_age: 35 });
    assert.equal(filled.eligible_nationalities, 'VN, LA');
    assert.equal(filled.max_age, 35);

    const empty = toScholarshipForm({ id: 1, eligible_nationalities: null, max_age: null });
    assert.equal(empty.eligible_nationalities, '');
    assert.equal(empty.max_age, '');
  });
});
