import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getAlertListState } from '~/pages/profile/helpers/getAlertListState.js';

describe('getAlertListState', () => {
  it('trả về loading khi đang tải', () => {
    assert.equal(getAlertListState({ isLoading: true, isError: false, fetchStatus: 'fetching', count: 0 }), 'loading');
  });

  it('trả về error khi tải lỗi', () => {
    assert.equal(getAlertListState({ isLoading: false, isError: true, fetchStatus: 'idle', count: 0 }), 'error');
  });

  it('trả về offline khi query bị paused và chưa có dữ liệu', () => {
    assert.equal(getAlertListState({ isLoading: false, isError: false, fetchStatus: 'paused', count: 0 }), 'offline');
  });

  it('giữ trạng thái data nếu đã có dữ liệu kể cả khi refetch bị paused', () => {
    assert.equal(getAlertListState({ isLoading: false, isError: false, fetchStatus: 'paused', count: 2 }), 'data');
    assert.equal(getAlertListState({ isLoading: false, isError: false, fetchStatus: 'idle', count: 1 }), 'data');
  });

  it('trả về empty khi đã tải xong nhưng không có theo dõi nào', () => {
    assert.equal(getAlertListState({ isLoading: false, isError: false, fetchStatus: 'idle', count: 0 }), 'empty');
  });
});
