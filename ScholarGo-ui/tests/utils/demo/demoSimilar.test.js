import test from 'node:test';
import assert from 'node:assert/strict';

import { DEMO_SCHOLARSHIPS } from '~/utils/demo/demoData.js';
import { buildDemoSimilarScholarships } from '~/utils/demo/demoSimilar.js';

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

test('đối chiếu dữ liệu nguồn DEMO_SCHOLARSHIPS: học bổng d1 có gợi ý tương tự và không tự lặp', () => {
  const chevening = DEMO_SCHOLARSHIPS.find((s) => s.id === 'd1');
  const results = buildDemoSimilarScholarships(chevening, DEMO_SCHOLARSHIPS);

  assert.ok(results.length >= 1 && results.length <= 6);
  assert.equal(results.some((s) => s.id === chevening.id), false);
});
