import test from 'node:test';
import assert from 'node:assert/strict';

import { buildRecommendBannerProps } from '~/pages/recommend/helpers/buildRecommendBannerProps.js';

test('tổng hợp độ sẵn sàng, nhãn nguồn xếp hạng và các trường hồ sơ còn thiếu', () => {
  const result = buildRecommendBannerProps({
    readiness: { overall: 0.754 },
    profileGaps: ['gpa', 'target_country'],
    enrichmentGaps: ['bio'],
    source: 'ai',
  });

  assert.deepEqual(result, {
    readinessPct: 75,
    missingCore: 'GPA, quốc gia mục tiêu',
    missingExtra: 'mục tiêu cá nhân',
    sourceLabel: 'Xếp hạng bằng AI',
    isRulesFallback: false,
    hasMissing: true,
  });
});

test('dùng nguồn mặc định rules và xử lý readiness/gaps rỗng an toàn', () => {
  const result = buildRecommendBannerProps({});

  assert.deepEqual(result, {
    readinessPct: null,
    missingCore: '',
    missingExtra: '',
    sourceLabel: 'Gợi ý theo tiêu chí hồ sơ',
    isRulesFallback: true,
    hasMissing: false,
  });
});
