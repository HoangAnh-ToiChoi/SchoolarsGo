import test from 'node:test';
import assert from 'node:assert/strict';

import { getAssistantMode } from '~/pages/chat/helpers/getAssistantMode';

const status = (online, chat) => ({ online, queueLength: 0, consent: { chat } });

test('trợ lý chạy và đã đồng ý → chế độ AI', () => {
  assert.deepEqual(getAssistantMode(status(true, true)), { isConsented: true, isBasic: false, canEnable: false });
});

test('trợ lý chạy, chưa đồng ý → chế độ cơ bản, được mời bật', () => {
  assert.deepEqual(getAssistantMode(status(true, false)), { isConsented: false, isBasic: true, canEnable: true });
});

test('trợ lý tắt (production không có chatbot, laptop tắt) → chế độ cơ bản, không mời bật dù chưa đồng ý', () => {
  assert.deepEqual(getAssistantMode(status(false, false)), { isConsented: false, isBasic: true, canEnable: false });
  assert.deepEqual(getAssistantMode({ online: false }), { isConsented: false, isBasic: true, canEnable: false });
});

test('trợ lý tắt nhưng đã đồng ý từ trước → chế độ cơ bản, vẫn tính là đã đồng ý để còn rút lại được', () => {
  assert.deepEqual(getAssistantMode(status(false, true)), { isConsented: true, isBasic: true, canEnable: false });
});
