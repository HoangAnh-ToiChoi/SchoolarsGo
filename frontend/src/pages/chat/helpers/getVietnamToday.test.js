import test from 'node:test';
import assert from 'node:assert/strict';

import { getVietnamToday } from '~/pages/chat/helpers/getVietnamToday';

test('đổi ngày đúng nửa đêm giờ Việt Nam, không theo múi giờ của máy', () => {
  assert.equal(getVietnamToday(new Date('2027-01-15T16:59:59Z')), '2027-01-15');
  assert.equal(getVietnamToday(new Date('2027-01-15T17:00:00Z')), '2027-01-16');
});
