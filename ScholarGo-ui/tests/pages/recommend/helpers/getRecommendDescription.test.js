import test from 'node:test';
import assert from 'node:assert/strict';

import { getRecommendDescription } from '~/pages/recommend/helpers/getRecommendDescription.js';

test('trả về mô tả đúng theo từng trạng thái loading, offline, data và các trạng thái còn lại', () => {
  assert.match(getRecommendDescription('loading', 0), /Đang phân tích/);
  assert.match(getRecommendDescription('offline', 0), /chờ kết nối mạng/);
  assert.equal(getRecommendDescription('data', 5), 'Tìm thấy 5 học bổng phù hợp với hồ sơ của bạn');
  assert.match(getRecommendDescription('empty', 0), /Gợi ý học bổng/);
  assert.match(getRecommendDescription('error', 0), /Gợi ý học bổng/);
});
