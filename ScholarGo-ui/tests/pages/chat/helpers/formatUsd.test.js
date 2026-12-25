import test from 'node:test';
import assert from 'node:assert/strict';

import { formatUsd } from '~/pages/chat/helpers/formatUsd';

test('formatUsd: ba chữ số có nghĩa, chi phí rất nhỏ vẫn đọc được', () => {
  assert.equal(formatUsd(0.00083826), '0,000838 USD');
  assert.equal(formatUsd(0.0000001), '0,0000001 USD');
  assert.equal(formatUsd(0.0125), '0,0125 USD');
  assert.equal(formatUsd(0), '0 USD');
});
