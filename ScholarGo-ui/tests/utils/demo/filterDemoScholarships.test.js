import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { filterDemoScholarships } from '~/utils/demo/filterDemoScholarships.js';

const ITEMS = [
  { id: 'a', title: 'Chevening', provider: 'Chính phủ Anh', country: 'UK', degree: 'Master', language: 'English', coverage: 'Full', field_of_study: 'Khoa học dữ liệu, Kinh tế', min_gpa: 3.0, min_ielts: 6.5, amount: 45000 },
  { id: 'b', title: 'Vallet', provider: 'Quỹ Rencontres du Vietnam', country: 'Vietnam', degree: 'Bachelor', language: 'Vietnamese', coverage: 'Partial', field_of_study: 'Toán học', min_gpa: 3.2, min_ielts: null, amount: 1500 },
  { id: 'c', title: 'Commonwealth', provider: 'CSC', country: 'United Kingdom', degree: 'Any', language: 'English', coverage: 'Full', field_of_study: null, min_gpa: null, min_ielts: 7.0, amount: null },
  { id: 'd', title: 'Eiffel', provider: 'Bộ Ngoại giao Pháp', country: 'France', degree: 'PhD', language: 'French', coverage: 'Full', field_of_study: 'Kỹ thuật', min_gpa: 3.5, min_ielts: null, amount: 25000 },
];

const ids = (params) => filterDemoScholarships(ITEMS, params).map((s) => s.id);

describe('filterDemoScholarships', () => {
  it('không có bộ lọc (hoặc giá trị rỗng, phân trang) thì giữ tất cả', () => {
    assert.deepEqual(ids({}), ['a', 'b', 'c', 'd']);
    assert.deepEqual(ids({ country: '', page: 2, limit: 20 }), ['a', 'b', 'c', 'd']);
  });

  it('search: tên hoặc đơn vị cấp, không phân biệt hoa thường', () => {
    assert.deepEqual(ids({ search: 'chev' }), ['a']);
    assert.deepEqual(ids({ search: 'RENCONTRES' }), ['b']);
  });

  it('country: chứa chuỗi, không phân biệt hoa thường', () => {
    assert.deepEqual(ids({ country: 'uk' }), ['a']);
    assert.deepEqual(ids({ country: 'kingdom' }), ['c']);
  });

  it('degree: bằng nhau, bậc cụ thể thì kèm học bổng "Any"', () => {
    assert.deepEqual(ids({ degree: 'Master' }), ['a', 'c']);
    assert.deepEqual(ids({ degree: 'PhD' }), ['c', 'd']);
    assert.deepEqual(ids({ degree: 'Any' }), ['c']);
  });

  it('language: bằng nhau', () => {
    assert.deepEqual(ids({ language: 'English' }), ['a', 'c']);
  });

  it('coverage: bằng nhau', () => {
    assert.deepEqual(ids({ coverage: 'Partial' }), ['b']);
  });

  it('field: chứa trong field_of_study, bỏ học bổng không ghi ngành', () => {
    assert.deepEqual(ids({ field: 'khoa học' }), ['a']);
  });

  it('min_gpa: giữ học bổng không yêu cầu hoặc yêu cầu ≤ GPA', () => {
    assert.deepEqual(ids({ min_gpa: '3.2' }), ['a', 'b', 'c']);
  });

  it('min_ielts: giữ học bổng không yêu cầu hoặc yêu cầu ≤ IELTS', () => {
    assert.deepEqual(ids({ min_ielts: '6.5' }), ['a', 'b', 'd']);
  });

  it('amount_min: số tiền ≥ mức, học bổng không ghi số tiền bị loại', () => {
    assert.deepEqual(ids({ amount_min: '20000' }), ['a', 'd']);
  });

  it('scope: trong nước / du học suy từ quốc gia', () => {
    assert.deepEqual(ids({ scope: 'domestic' }), ['b']);
    assert.deepEqual(ids({ scope: 'international' }), ['a', 'c', 'd']);
  });

  it('kết hợp nhiều bộ lọc: phải khớp tất cả', () => {
    assert.deepEqual(ids({ degree: 'Master', language: 'English', min_ielts: '7' }), ['a', 'c']);
    assert.deepEqual(ids({ degree: 'Master', coverage: 'Full', amount_min: '1000', scope: 'international' }), ['a']);
  });
});
