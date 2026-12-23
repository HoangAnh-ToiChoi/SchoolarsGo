import test from 'node:test';
import assert from 'node:assert/strict';

import { classifyRecommendState } from '~/pages/recommend/helpers/classifyRecommendState.js';

test('trả về loading khi đang tải', () => {
  assert.equal(classifyRecommendState({ isLoading: true, error: null, items: [] }), 'loading');
});

test('trả về incomplete_profile cho lỗi PROFILE_REQUIRED hoặc PROFILE_INCOMPLETE', () => {
  assert.equal(classifyRecommendState({ isLoading: false, error: { code: 'PROFILE_REQUIRED' }, items: [] }), 'incomplete_profile');
  assert.equal(classifyRecommendState({ isLoading: false, error: { code: 'PROFILE_INCOMPLETE' }, items: [] }), 'incomplete_profile');
});

test('trả về error cho lỗi mạng hoặc lỗi máy chủ khác', () => {
  assert.equal(classifyRecommendState({ isLoading: false, error: { status: 500, message: 'Server error' }, items: [] }), 'error');
  assert.equal(classifyRecommendState({ isLoading: false, error: new Error('Network error'), items: [] }), 'error');
});

test('trả về offline khi query bị paused vì mất mạng và chưa có dữ liệu', () => {
  assert.equal(classifyRecommendState({ isLoading: false, fetchStatus: 'paused', error: null, items: [] }), 'offline');
  assert.equal(classifyRecommendState({ isLoading: false, fetchStatus: 'paused', error: null, items: undefined }), 'offline');
});

test('trả về empty khi danh sách rỗng hoặc không phải mảng', () => {
  assert.equal(classifyRecommendState({ isLoading: false, fetchStatus: 'idle', error: null, items: [] }), 'empty');
  assert.equal(classifyRecommendState({ isLoading: false, error: null, items: null }), 'empty');
});

test('trả về data khi có ít nhất một gợi ý kể cả khi refetch bị paused', () => {
  assert.equal(classifyRecommendState({ isLoading: false, error: null, items: [{ scholarship: { id: '1' } }] }), 'data');
  assert.equal(
    classifyRecommendState({ isLoading: false, fetchStatus: 'paused', error: null, items: [{ scholarship: { id: '1' } }] }),
    'data'
  );
});
