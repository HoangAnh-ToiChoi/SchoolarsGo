import test from 'node:test';
import assert from 'node:assert/strict';

import { groupSources } from '~/pages/chat/helpers/groupSources';

const [first, second, tenth] = [{ n: 1 }, { n: 2 }, { n: 10 }];

test('tách nguồn được trích và nguồn chỉ được đọc', () => {
  assert.deepEqual(groupSources([first, second, tenth], 'Hạn 31/01 [2], IELTS 6.5 [10].'), { cited: [second, tenth], others: [first], uncited: [] });
});

test('trích đủ mọi thẻ → không còn nhóm nào khác', () => {
  assert.deepEqual(groupSources([first, second], 'Hạn 31/01 [1], IELTS 6.5 [2].'), { cited: [first, second], others: [], uncited: [] });
});

test('[10] không tính là trích [1]', () => {
  assert.deepEqual(groupSources([first, tenth], 'IELTS 6.5 [10].'), { cited: [tenth], others: [first], uncited: [] });
});

test('số trích dẫn đọc như chữ trong câu trả lời: "[01]" là thẻ 1 (bấm được) nên thẻ 1 là nguồn', () => {
  assert.deepEqual(groupSources([first], 'Hạn nộp 31/01 [01].'), { cited: [first], others: [], uncited: [] });
  assert.deepEqual(groupSources([first, second, tenth], 'Hạn 31/01 [1] và học phí [02].'), { cited: [first, second], others: [tenth], uncited: [] });
});

test('số trích dẫn nằm trong chữ đậm hoặc ngay sau link vẫn tính', () => {
  assert.deepEqual(groupSources([first, second], '**Hạn nộp [2]** xem https://example.org/a[1]'), { cited: [first, second], others: [], uncited: [] });
});

test('số ba chữ số không phải số trích dẫn (chữ trong câu trả lời cũng không bấm được)', () => {
  const hundredth = { n: 100 };
  assert.deepEqual(groupSources([hundredth], 'Xem [100].'), { cited: [], others: [], uncited: [hundredth] });
});

test('không trích số nào → mọi thẻ là "không được trích", không thẻ nào thành nguồn', () => {
  assert.deepEqual(groupSources([first, second], 'Không ghi số'), { cited: [], others: [], uncited: [first, second] });
  assert.deepEqual(groupSources([first], ''), { cited: [], others: [], uncited: [first] });
  assert.deepEqual(groupSources([first], undefined), { cited: [], others: [], uncited: [first] });
});

test('chỉ trích số không có thẻ ([7] khi có một nguồn) → cũng là không được trích', () => {
  assert.deepEqual(groupSources([first], 'Hạn nộp 05/11/2027 [7].'), { cited: [], others: [], uncited: [first] });
});

test('trích cả số có thẻ lẫn số không có thẻ → thẻ có số vẫn là nguồn', () => {
  assert.deepEqual(groupSources([first, second], 'Hạn 31/01 [1], học phí [7].'), { cited: [first], others: [second], uncited: [] });
});

test('không có thẻ nguồn → cả ba nhóm rỗng, dù câu trả lời có ghi số', () => {
  const empty = { cited: [], others: [], uncited: [] };
  assert.deepEqual(groupSources([], 'x [1]'), empty);
  assert.deepEqual(groupSources(undefined, 'x [1]'), empty);
  assert.deepEqual(groupSources(null, undefined), empty);
});
