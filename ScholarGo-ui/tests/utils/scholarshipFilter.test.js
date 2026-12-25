import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { findUnfollowableKey, getFilterLabel, getFollowHint, pickUsedFilters, summarizeFilters, toQueryString } from '~/utils/scholarshipFilter.js';

describe('getFilterLabel', () => {
  it('giữ nguyên nhãn của hàng bộ lọc đang bật', () => {
    assert.equal(getFilterLabel('search', 'DAAD'), 'Từ khóa: DAAD');
    assert.equal(getFilterLabel('degree', 'Master'), 'Bậc học: Thạc sĩ (Master)');
    assert.equal(getFilterLabel('country', 'Japan'), 'Quốc gia: Nhật Bản');
    assert.equal(getFilterLabel('min_gpa', '3.2'), 'GPA từ 3.2');
    assert.equal(getFilterLabel('min_ielts', '6.5'), 'IELTS từ 6.5');
    assert.equal(getFilterLabel('amount_min', '10000'), 'Từ 10.000 USD');
    assert.equal(getFilterLabel('lạ', 'x'), 'lạ: x');
  });
});

describe('summarizeFilters', () => {
  it('bậc học đứng trước quốc gia, bất kể thứ tự khóa', () => {
    assert.equal(summarizeFilters({ country: 'Japan', degree: 'Master' }), 'Thạc sĩ · Nhật Bản');
  });

  it('đọc được số, từ khóa, ngành học và giá trị không có trong bảng nhãn', () => {
    const filters = { search: 'AI', country: 'Brazil', coverage: 'Full', language: 'English', field: 'Y', min_gpa: 3, amount_min: 5000 };
    assert.equal(
      summarizeFilters(filters),
      'Từ khóa: AI · Brazil · Tiếng Anh · Toàn phần (Full) · Ngành học: Y · GPA từ 3 · Từ 5.000 USD'
    );
  });

  it('không có tiêu chí → chuỗi rỗng', () => {
    assert.equal(summarizeFilters({}), '');
    assert.equal(summarizeFilters(null), '');
    assert.equal(summarizeFilters(undefined), '');
  });
});

describe('pickUsedFilters', () => {
  it('bỏ ô trống, khoảng trắng, số 0 và khóa lạ', () => {
    const draft = { search: '  AI ', country: '', degree: undefined, field: '   ', min_gpa: '0', amount_min: '0.0', min_ielts: '6.5', page: 2 };
    assert.deepEqual(pickUsedFilters(draft), { search: 'AI', min_ielts: '6.5' });
  });

  it('từ khóa "0" vẫn là từ khóa', () => {
    assert.deepEqual(pickUsedFilters({ search: '0' }), { search: '0' });
  });
});

describe('getFollowHint', () => {
  it('chưa có tiêu chí → nói vì sao nút tắt', () => {
    assert.match(getFollowHint({}), /Chọn ít nhất một bộ lọc/);
  });

  it('có ngành hoặc số tiền → cảnh báo ít thông báo', () => {
    assert.match(getFollowHint({ field: 'Y' }), /ít thông báo/);
    assert.match(getFollowHint({ amount_min: '500', degree: 'Master' }), /ít thông báo/);
  });

  it('chữ quá 100 ký tự hoặc toàn ký hiệu → nói rõ ô nào sai', () => {
    assert.match(getFollowHint({ search: 'a'.repeat(101) }), /^Từ khóa .*100 ký tự/);
    assert.match(getFollowHint({ degree: 'Master', field: '%' }), /^Ngành học /);
    assert.equal(findUnfollowableKey({ search: 'a'.repeat(100), field: 'Khoa học', min_gpa: '3' }), undefined);
    assert.equal(findUnfollowableKey({ search: '!!!' }), 'search');
  });

  it('tiêu chí khác → không cần nói gì', () => {
    assert.equal(getFollowHint({ degree: 'Master' }), null);
  });
});

describe('toQueryString', () => {
  it('bỏ khóa rỗng, trang 1 không ghi lên URL', () => {
    assert.equal(toQueryString({}), '');
    assert.equal(toQueryString({ degree: 'Master', country: ' ' }), '?degree=Master');
    assert.equal(toQueryString({ search: 'a b' }, 2), '?search=a+b&page=2');
  });
});
