import test from 'node:test';
import assert from 'node:assert/strict';

import { isQueryFailed, isQueryOffline } from '~/utils/queryStatus';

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

test('hỏng mà chưa có dữ liệu → thay cả khung bằng khối lỗi', () => {
  assert.equal(isQueryFailed({ isError: true }, false), true);
});

test('tải lại ở nền hỏng nhưng còn dữ liệu cũ, hoặc không hỏng → giữ nguyên khung đang hiện', () => {
  assert.equal(isQueryFailed({ isError: true }, true), false);
  assert.equal(isQueryFailed({ isError: false }, false), false);
  assert.equal(isQueryFailed({ isError: false }, true), false);
});
