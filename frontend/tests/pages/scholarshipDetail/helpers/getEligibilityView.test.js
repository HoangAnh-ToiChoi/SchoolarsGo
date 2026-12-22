import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getEligibilityView } from '~/pages/scholarshipDetail/helpers/getEligibilityView.js';

const query = (overrides = {}) => ({ data: undefined, isError: false, fetchStatus: 'fetching', ...overrides });
const view = (overrides) => getEligibilityView({ isAuthLoading: false, isAuthenticated: true, query: query(), ...overrides });

describe('getEligibilityView', () => {
  it('đang khôi phục phiên thì chờ (không mời đăng nhập nhầm)', () => {
    assert.equal(view({ isAuthLoading: true, isAuthenticated: false }), 'loading');
  });

  it('khách thì mời đăng nhập', () => {
    assert.equal(view({ isAuthenticated: false, query: query({ fetchStatus: 'idle' }) }), 'guest');
  });

  it('đang tải, mất mạng (query tạm dừng), lỗi, có kết quả', () => {
    assert.equal(view(), 'loading');
    assert.equal(view({ query: query({ fetchStatus: 'paused' }) }), 'offline');
    assert.equal(view({ query: query({ isError: true, fetchStatus: 'idle' }) }), 'error');
    assert.equal(view({ query: query({ data: { overall: 'eligible', checks: [] }, isError: true }) }), 'result');
  });
});
