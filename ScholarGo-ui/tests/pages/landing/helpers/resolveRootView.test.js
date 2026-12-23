import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveRootView } from '~/pages/landing/helpers/resolveRootView.js';

describe('resolveRootView', () => {
  it('trả về loader khi đang khôi phục phiên đăng nhập để tránh nháy Landing Page', () => {
    assert.equal(resolveRootView({ isAuthenticated: false, isAuthLoading: true, search: '' }), 'loader');
    assert.equal(resolveRootView({ isAuthenticated: true, isAuthLoading: true, search: '?search=MEXT' }), 'loader');
  });

  it('trả về app khi người dùng đã đăng nhập', () => {
    assert.equal(resolveRootView({ isAuthenticated: true, isAuthLoading: false, search: '' }), 'app');
    assert.equal(resolveRootView({ isAuthenticated: true, isAuthLoading: false, search: '?country=Japan' }), 'app');
  });

  it('trả về redirect khi khách mở link gốc kèm tham số tìm kiếm/bộ lọc', () => {
    assert.equal(resolveRootView({ isAuthenticated: false, isAuthLoading: false, search: '?search=DAAD' }), 'redirect');
    assert.equal(resolveRootView({ isAuthenticated: false, isAuthLoading: false, search: '?degree=Master&country=UK' }), 'redirect');
  });

  it('trả về landing khi khách mở trang gốc không có query thực sự', () => {
    assert.equal(resolveRootView({ isAuthenticated: false, isAuthLoading: false, search: '' }), 'landing');
    assert.equal(resolveRootView({ isAuthenticated: false, isAuthLoading: false, search: '?' }), 'landing');
    assert.equal(resolveRootView({ isAuthenticated: false, isAuthLoading: false, search: undefined }), 'landing');
  });
});
