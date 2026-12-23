import test from 'node:test';
import assert from 'node:assert/strict';

import { groupSources } from '~/pages/chat/helpers/groupSources';

const [first, second, tenth] = [{ n: 1 }, { n: 2 }, { n: 10 }];

test('tách nguồn được trích và nguồn chỉ được đọc', () => {
  assert.deepEqual(groupSources([first, second, tenth], 'Hạn 31/01 [2], IELTS 6.5 [10].'), { cited: [second, tenth], others: [first] });
});

test('không trích số nào → hiện hết; không có nguồn → rỗng', () => {
  assert.deepEqual(groupSources([first, second], 'Không ghi số'), { cited: [first, second], others: [] });
  assert.deepEqual(groupSources(undefined, 'x [1]'), { cited: [], others: [] });
});
