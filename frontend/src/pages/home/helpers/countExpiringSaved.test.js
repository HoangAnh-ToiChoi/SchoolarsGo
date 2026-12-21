import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { countExpiringSaved } from '~/pages/home/helpers';

describe('countExpiringSaved', () => {
  const today = new Date('2026-12-20T00:00:00.000Z');

  it('trả 0 khi danh sách rỗng hoặc không hợp lệ', () => {
    assert.equal(countExpiringSaved(null, today), 0);
    assert.equal(countExpiringSaved([], today), 0);
  });

  it('chỉ đếm học bổng còn hạn trong 0 đến 7 ngày tới', () => {
    const saved = [
      { scholarship: { deadline: '2026-12-19' } }, // đã qua hạn (-1)
      { scholarship: { deadline: '2026-12-20' } }, // hôm nay (0)
      { scholarship: { deadline: '2026-12-25' } }, // còn 5 ngày
      { scholarship: { deadline: '2026-12-27' } }, // đúng 7 ngày
      { scholarship: { deadline: '2026-12-28' } }, // 8 ngày -> bỏ qua
      { scholarship: { deadline: null } },         // chưa công bố -> bỏ qua
    ];
    assert.equal(countExpiringSaved(saved, today), 3);
  });
});
