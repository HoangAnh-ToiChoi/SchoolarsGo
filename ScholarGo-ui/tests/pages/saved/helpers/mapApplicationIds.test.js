import test from 'node:test';
import assert from 'node:assert/strict';

import { mapApplicationIds } from '~/pages/saved/helpers';

test('lấy id học bổng từ bản ghi kèm theo, thiếu thì dùng scholarship_id', () => {
  const map = mapApplicationIds([
    { id: 'don1', scholarship: { id: 'hb1' }, scholarship_id: 'khac' },
    { id: 'don2', scholarship: null, scholarship_id: 'hb2' },
  ]);

  assert.deepEqual([...map], [['hb1', 'don1'], ['hb2', 'don2']]);
});

test('một học bổng có nhiều đơn thì giữ đơn đầu tiên', () => {
  const map = mapApplicationIds([{ id: 'don1', scholarship_id: 'hb1' }, { id: 'don2', scholarship_id: 'hb1' }]);

  assert.equal(map.get('hb1'), 'don1');
});

test('chưa có đơn hoặc đơn thiếu id học bổng thì map rỗng', () => {
  assert.equal(mapApplicationIds(undefined).size, 0);
  assert.equal(mapApplicationIds([{ id: 'don1' }]).size, 0);
});
