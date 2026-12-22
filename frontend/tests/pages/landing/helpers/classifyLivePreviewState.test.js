import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { classifyLivePreviewState } from '~/pages/landing/helpers/classifyLivePreviewState.js';

describe('classifyLivePreviewState', () => {
  it('ưu tiên giữ data khi đã có danh sách học bổng kể cả lúc đang refetch hoặc offline', () => {
    const items = [{ id: '1', title: 'MEXT' }];
    assert.equal(classifyLivePreviewState({ isLoading: false, isError: false, fetchStatus: 'paused', items }), 'data');
    assert.equal(classifyLivePreviewState({ isLoading: true, isError: true, fetchStatus: 'fetching', items }), 'data');
  });

  it('trả về offline khi query bị paused lúc mất mạng, không rơi xuống empty', () => {
    assert.equal(classifyLivePreviewState({ isLoading: false, isError: false, fetchStatus: 'paused', items: [] }), 'offline');
  });

  it('trả về loading, error và empty đúng thứ tự ưu tiên khi online', () => {
    assert.equal(classifyLivePreviewState({ isLoading: true, isError: false, fetchStatus: 'fetching', items: [] }), 'loading');
    assert.equal(classifyLivePreviewState({ isLoading: false, isError: true, fetchStatus: 'idle', items: [] }), 'error');
    assert.equal(classifyLivePreviewState({ isLoading: false, isError: false, fetchStatus: 'idle', items: [] }), 'empty');
  });
});
