import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { mergeForYou } from '~/pages/home/helpers';

describe('mergeForYou', () => {
  it('đặt học bổng hợp nhất lên đầu, giữ thứ tự của từng phần', () => {
    const merged = mergeForYou([{ id: 'x' }, { id: 'y' }], [{ id: 'a' }, { id: 'b' }]);
    assert.deepEqual(merged.map((item) => item.id), ['x', 'y', 'a', 'b']);
  });

  it('bỏ học bổng trong danh sách thường đã có ở phần đầu (không lặp thẻ)', () => {
    const merged = mergeForYou([{ id: 'b', reason: 'hợp CV' }], [{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    assert.deepEqual(merged.map((item) => item.id), ['b', 'a', 'c']);
    assert.equal(merged[0].reason, 'hợp CV');
  });

  it('phần ưu tiên chưa tải / lỗi (undefined) thì trả nguyên danh sách thường', () => {
    assert.deepEqual(mergeForYou(undefined, [{ id: 'a' }]), [{ id: 'a' }]);
    assert.deepEqual(mergeForYou([{ id: 'x' }], undefined), [{ id: 'x' }]);
    assert.deepEqual(mergeForYou(), []);
  });
});
