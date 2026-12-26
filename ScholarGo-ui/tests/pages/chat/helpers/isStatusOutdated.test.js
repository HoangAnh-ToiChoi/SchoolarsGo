import test from 'node:test';
import assert from 'node:assert/strict';

import { isStatusOutdated } from '~/pages/chat/helpers/isStatusOutdated';

const status = (online, chat) => ({ online, queueLength: 0, consent: { chat } });
const AI = { mode: 'ai', basicReason: null };
const basic = (basicReason) => ({ mode: 'basic', basicReason });

test('kết quả của lượt khớp trạng thái trang đang giữ → không hỏi lại', () => {
  assert.equal(isStatusOutdated(status(true, true), AI), false);
  assert.equal(isStatusOutdated(status(true, false), basic('noConsent')), false);
  assert.equal(isStatusOutdated(status(false, false), basic('offline')), false);
  assert.equal(isStatusOutdated(status(false, true), basic('offline')), false);
  assert.equal(isStatusOutdated(status(true, true), basic('busy')), false);
});

test('mở trang lúc trợ lý tắt, nay đã bật → API mời bật (noConsent) hoặc trả lời bằng AI: phải hỏi lại', () => {
  assert.equal(isStatusOutdated(status(false, false), basic('noConsent')), true);
  assert.equal(isStatusOutdated(status(false, true), AI), true);
  assert.equal(isStatusOutdated(status(false, true), basic('busy')), true);
});

test('mở trang lúc trợ lý bật, nay đã tắt → phải hỏi lại', () => {
  assert.equal(isStatusOutdated(status(true, true), basic('offline')), true);
  assert.equal(isStatusOutdated(status(true, false), basic('offline')), true);
});

test('đồng ý hoặc rút lại ở một tab khác → phải hỏi lại', () => {
  assert.equal(isStatusOutdated(status(true, true), basic('noConsent')), true);
  assert.equal(isStatusOutdated(status(true, false), AI), true);
});

test('hết lượt trong ngày không cho biết trợ lý bật hay tắt → chỉ so phần đồng ý', () => {
  assert.equal(isStatusOutdated(status(false, true), basic('dailyLimit')), false);
  assert.equal(isStatusOutdated(status(true, true), basic('dailyLimit')), false);
});

test('chưa có trạng thái, hoặc server không gửi lý do / gửi lý do lạ → không đoán', () => {
  assert.equal(isStatusOutdated(undefined, AI), false);
  assert.equal(isStatusOutdated(status(true, true), basic(null)), false);
  assert.equal(isStatusOutdated(status(true, true), basic('toString')), false);
});
