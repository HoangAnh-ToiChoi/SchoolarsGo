import test from 'node:test';
import assert from 'node:assert/strict';

import { buildDemoSimilarScholarships } from './demoSimilar.js';

const source = { id: 'a', country: 'UK', degree: 'Master', field_of_study: 'Kinh tế' };

test('bỏ chính học bổng đang xem và học bổng không chung điểm nào', () => {
  const scholarships = [
    source,
    { id: 'b', country: 'UK', degree: 'Bachelor', field_of_study: 'Y' },
    { id: 'c', country: 'Japan', degree: 'PhD', field_of_study: 'Luật' },
  ];

  assert.deepEqual(buildDemoSimilarScholarships(source, scholarships).map((s) => s.id), ['b']);
});

test('nhiều điểm chung xếp trước, cùng điểm giữ nguyên thứ tự ban đầu', () => {
  const scholarships = [
    { id: 'one', country: 'UK', degree: 'PhD', field_of_study: 'Y' },
    { id: 'three', country: 'UK', degree: 'Master', field_of_study: 'Kinh tế' },
    { id: 'two', country: 'UK', degree: 'Master', field_of_study: 'Y' },
    { id: 'one-b', country: 'France', degree: 'Master', field_of_study: 'Luật' },
  ];

  assert.deepEqual(buildDemoSimilarScholarships(source, scholarships).map((s) => s.id), ['three', 'two', 'one', 'one-b']);
});

test('chỉ trả tối đa 6 học bổng và không khớp khi nguồn thiếu trường', () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, country: 'UK' }));
  assert.equal(buildDemoSimilarScholarships(source, many).length, 6);

  const blankSource = { id: 'x', country: null, degree: '', field_of_study: undefined };
  assert.equal(buildDemoSimilarScholarships(blankSource, [{ id: 'y', country: null, degree: '' }]).length, 0);
});
