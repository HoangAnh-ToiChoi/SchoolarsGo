import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { findBestCompareIndices } from '~/pages/compare/helpers';

describe('findBestCompareIndices', () => {
  const today = new Date('2026-12-01T00:00:00.000Z');

  it('trả rỗng khi có ít hơn 2 học bổng', () => {
    assert.deepEqual(findBestCompareIndices([], today), {});
    assert.deepEqual(findBestCompareIndices([{ id: '1' }], today), {});
  });

  it('chọn đúng ô tốt nhất theo hạn nộp xa hơn, số tiền cao hơn, tài trợ rộng hơn và yêu cầu thấp hơn', () => {
    const items = [
      { id: '1', deadline: '2026-12-15', amount: 15000, currency: 'USD', coverage: 'Partial', min_gpa: 3.5, min_ielts: 7.0 },
      { id: '2', deadline: '2027-01-20', amount: 25000, currency: 'USD', coverage: 'Full', min_gpa: 3.0, min_ielts: 6.5 },
    ];
    const best = findBestCompareIndices(items, today);

    assert.equal(best.deadline.has(1), true);
    assert.equal(best.deadline.has(0), false);
    assert.equal(best.amount.has(1), true);
    assert.equal(best.coverage.has(1), true);
    assert.equal(best.min_gpa.has(1), true);
    assert.equal(best.min_ielts.has(1), true);
  });

  it('không tô nổi khi mọi cột bằng nhau hoặc khác đơn vị tiền tệ', () => {
    const items = [
      { id: '1', amount: 10000, currency: 'USD', min_gpa: 3.2, coverage: 'Full' },
      { id: '2', amount: 10000, currency: 'EUR', min_gpa: 3.2, coverage: 'Full' },
    ];
    const best = findBestCompareIndices(items, today);

    assert.equal(best.amount.size, 0);
    assert.equal(best.min_gpa.size, 0);
    assert.equal(best.coverage.size, 0);
  });
});
