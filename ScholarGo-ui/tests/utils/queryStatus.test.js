import test from 'node:test';
import assert from 'node:assert/strict';

import { isQueryOffline } from '~/utils/queryStatus';

const PAUSED = { isLoading: false, isError: false, fetchStatus: 'paused' };

test('chờ mạng khi query bị tạm dừng và chưa có dữ liệu', () => {
  assert.equal(isQueryOffline(PAUSED, false), true);
});

test('đã có dữ liệu thì vẫn hiện dữ liệu dù đang mất mạng', () => {
  assert.equal(isQueryOffline(PAUSED, true), false);
});

test('đang tải, đã lỗi hoặc query đang chạy thì không phải chờ mạng', () => {
  assert.equal(isQueryOffline({ ...PAUSED, isLoading: true }, false), false);
  assert.equal(isQueryOffline({ ...PAUSED, isError: true }, false), false);
  assert.equal(isQueryOffline({ ...PAUSED, fetchStatus: 'idle' }, false), false);
});
