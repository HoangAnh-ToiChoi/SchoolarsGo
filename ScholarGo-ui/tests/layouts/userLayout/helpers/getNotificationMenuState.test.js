import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getNotificationMenuState } from '~/layouts/userLayout/helpers/getNotificationMenuState.js';

describe('getNotificationMenuState', () => {
  it('chờ khi đang khôi phục phiên và trả về guest khi chắc chắn chưa đăng nhập', () => {
    assert.equal(
      getNotificationMenuState({ isAuthLoading: true, isAuthenticated: false, isLoading: false, isError: false, count: 0 }),
      'loading'
    );
    assert.equal(getNotificationMenuState({ isAuthenticated: false, isLoading: false, isError: false, count: 0 }), 'guest');
  });

  it('trả về loading, error và offline đúng thứ tự ưu tiên', () => {
    assert.equal(getNotificationMenuState({ isAuthenticated: true, isLoading: true, isError: false, count: 0 }), 'loading');
    assert.equal(getNotificationMenuState({ isAuthenticated: true, isLoading: false, isError: true, count: 0 }), 'error');
    assert.equal(
      getNotificationMenuState({ isAuthenticated: true, isLoading: false, isError: false, fetchStatus: 'paused', count: 0 }),
      'offline'
    );
  });

  it('giữ data khi đã có thông báo kể cả khi refetch bị paused, và empty khi rỗng lúc online', () => {
    assert.equal(
      getNotificationMenuState({ isAuthenticated: true, isLoading: false, isError: false, fetchStatus: 'paused', count: 3 }),
      'data'
    );
    assert.equal(
      getNotificationMenuState({ isAuthenticated: true, isLoading: false, isError: false, fetchStatus: 'idle', count: 0 }),
      'empty'
    );
  });
});
