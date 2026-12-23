import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { nextTicketRefetchMs, TICKET_MIN_REFRESH_MS, TICKET_REFRESH_MARGIN_MS } from '~/layouts/userLayout/helpers/nextTicketRefetchMs.js';

const NOW = Date.parse('2026-12-03T10:00:00.000Z');

describe('nextTicketRefetchMs', () => {
  it('xin vé mới trước hạn một khoảng an toàn', () => {
    const expiresAt = new Date(NOW + 15 * 60 * 1000).toISOString();
    assert.equal(nextTicketRefetchMs(expiresAt, NOW), 15 * 60 * 1000 - TICKET_REFRESH_MARGIN_MS);
  });

  it('vé sắp hết hạn hoặc đã hết hạn thì không xin dồn dập', () => {
    const soon = new Date(NOW + 10 * 1000).toISOString();
    const past = new Date(NOW - 5000).toISOString();
    assert.equal(nextTicketRefetchMs(soon, NOW), TICKET_MIN_REFRESH_MS);
    assert.equal(nextTicketRefetchMs(past, NOW), TICKET_MIN_REFRESH_MS);
  });

  it('chưa có vé hoặc expires_at hỏng thì dùng mức tối thiểu', () => {
    assert.equal(nextTicketRefetchMs(undefined, NOW), TICKET_MIN_REFRESH_MS);
    assert.equal(nextTicketRefetchMs('không phải ngày', NOW), TICKET_MIN_REFRESH_MS);
  });
});
