import assert from 'node:assert/strict';
import test from 'node:test';

import { canAttachUnreadCv } from '~/pages/applicationDetail/helpers';

test('hết lượt, CV ảnh scan, AI hoặc máy chủ lỗi: vẫn cho gắn CV', () => {
  [422, 429, 500, 502, 503, 504].forEach((status) => assert.equal(canAttachUnreadCv({ status }), true, `lỗi ${status}`));
});

test('file không phải CV, chưa đăng nhập hoặc mất mạng: không gắn', () => {
  [400, 401, 413, undefined].forEach((status) => assert.equal(canAttachUnreadCv({ status }), false, `lỗi ${status}`));
  assert.equal(canAttachUnreadCv(undefined), false);
});
