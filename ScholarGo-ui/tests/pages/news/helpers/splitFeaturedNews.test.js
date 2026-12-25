import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatNewsDate, splitFeaturedNews } from '~/pages/news/helpers';

describe('splitFeaturedNews', () => {
  it('trả null và mảng rỗng khi không có tin', () => {
    assert.deepEqual(splitFeaturedNews([]), { featured: null, rest: [] });
    assert.deepEqual(splitFeaturedNews(null), { featured: null, rest: [] });
  });

  it('tách bài đầu làm bài nổi bật và giữ các bài sau theo đúng thứ tự', () => {
    const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const { featured, rest } = splitFeaturedNews(items);
    assert.deepEqual(featured, { id: 1 });
    assert.deepEqual(rest, [{ id: 2 }, { id: 3 }]);
  });
});

describe('formatNewsDate', () => {
  it('định dạng ngày hợp lệ và trả rỗng với giá trị thiếu', () => {
    assert.equal(formatNewsDate(''), '');
    assert.match(formatNewsDate('2026-12-20T00:00:00Z'), /\d{2}\/\d{2}\/2026/);
  });
});
