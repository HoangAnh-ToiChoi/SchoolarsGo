import test from 'node:test';
import assert from 'node:assert/strict';

import { getBasicModeLabel } from '~/pages/chat/helpers/getBasicModeLabel';

test('mỗi lý do một nhãn riêng: chưa đồng ý không nói AI tắt', () => {
  assert.match(getBasicModeLabel('noConsent'), /chưa bật trợ lý AI/);
  assert.doesNotMatch(getBasicModeLabel('noConsent'), /đang tắt|bận|nâng cấp/);
  assert.match(getBasicModeLabel('offline'), /đang tắt/);
  assert.doesNotMatch(getBasicModeLabel('offline'), /bật trợ lý/i);
  assert.match(getBasicModeLabel('busy'), /bận/);
  assert.match(getBasicModeLabel('dailyLimit'), /hết lượt hỏi AI/);
});

test('không có lý do (tin đã lưu) hoặc lý do lạ → nhãn chung', () => {
  assert.equal(getBasicModeLabel(null), 'Chế độ cơ bản');
  assert.equal(getBasicModeLabel(undefined), 'Chế độ cơ bản');
  assert.equal(getBasicModeLabel('toString'), 'Chế độ cơ bản');
});
