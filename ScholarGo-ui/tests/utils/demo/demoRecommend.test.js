import test from 'node:test';
import assert from 'node:assert/strict';

import { buildDemoRecommendations } from '~/utils/demo/demoRecommend.js';

test('sắp xếp gợi ý demo theo điểm giảm dần và có lý do cho từng học bổng', () => {
  const profile = { gpa: 3.5, target_degree: 'Master', target_country: 'Nhật Bản' };
  const scholarships = [
    { id: '1', country: 'UK', degree: 'Bachelor', min_gpa: 3.8 },
    { id: '2', country: 'Japan', degree: 'Master', min_gpa: 3.0 },
  ];

  const items = buildDemoRecommendations(profile, scholarships, 10);
  assert.equal(items.length, 2);
  assert.equal(items[0].scholarship.id, '2');
  assert.ok(items[0].reasons.length > 0);
  assert.equal(items[0].match_source, 'rules');
});
