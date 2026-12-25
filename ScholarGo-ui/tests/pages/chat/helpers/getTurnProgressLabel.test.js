import test from 'node:test';
import assert from 'node:assert/strict';

import { getTurnProgressLabel } from '~/pages/chat/helpers/getTurnProgressLabel';

test('ưu tiên vị trí hàng đợi, rồi tới nhãn bước', () => {
  assert.equal(getTurnProgressLabel({ queuePosition: 2, step: null }), 'Đang chờ lượt — bạn đứng thứ 2 trong hàng đợi');
  assert.equal(getTurnProgressLabel({ queuePosition: null, step: 'retrieve' }), 'Đang tìm tài liệu liên quan');
});

test('chưa có bước hoặc bước lạ → nhãn chung', () => {
  assert.equal(getTurnProgressLabel({ queuePosition: null, step: null }), 'Đang kết nối trợ lý');
  assert.equal(getTurnProgressLabel({ step: 'plan' }), 'Đang kết nối trợ lý');
});
