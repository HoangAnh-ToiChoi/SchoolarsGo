import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getLoginLockState } from '~/pages/admin/users/helpers/getLoginLockState.js';

const NOW = new Date('2026-12-03T10:00:00Z').getTime();

describe('getLoginLockState', () => {
  it('bị block hẳn', () => {
    assert.equal(getLoginLockState({ login_blocked_at: '2026-12-03T09:00:00Z' }, NOW), 'blocked');
  });

  it('còn khóa tạm khi login_locked_until ở tương lai', () => {
    assert.equal(getLoginLockState({ login_locked_until: '2026-12-03T10:05:00Z' }, NOW), 'locked');
  });

  it('khóa tạm đã hết hạn, chưa từng khóa hoặc thiếu trường thì không bị khóa', () => {
    assert.equal(getLoginLockState({ login_locked_until: '2026-12-03T09:55:00Z' }, NOW), null);
    assert.equal(getLoginLockState({ login_locked_until: null, login_blocked_at: null }, NOW), null);
    assert.equal(getLoginLockState({}, NOW), null);
    assert.equal(getLoginLockState(null, NOW), null);
  });

  it('block thắng khóa tạm', () => {
    assert.equal(getLoginLockState({ login_blocked_at: '2026-12-03T09:00:00Z', login_locked_until: '2026-12-03T10:05:00Z' }, NOW), 'blocked');
  });
});
