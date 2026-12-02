import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getDashboardTab } from './getDashboardTab.js';
import { ROUTES } from '~/utils/routes';

const tabOf = (query) => getDashboardTab(new URLSearchParams(query));

describe('getDashboardTab', () => {
  it('thiếu hoặc lạ → tổng quan', () => {
    assert.equal(tabOf(''), 'overview');
    assert.equal(tabOf('tab=la'), 'overview');
  });

  it('đường dẫn "Quản lý theo dõi" mở đúng tab hồ sơ', () => {
    const { search } = new URL(ROUTES.scholarshipAlerts, 'http://localhost');
    assert.equal(tabOf(search), 'profile');
  });
});
