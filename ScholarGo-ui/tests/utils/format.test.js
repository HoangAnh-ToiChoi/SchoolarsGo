import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';

import { formatCurrency, formatDate } from '~/utils/format.js';

describe('formatDate', () => {
  it('định dạng ngày theo mẫu dd/MM/yyyy và trả chuỗi rỗng khi thiếu giá trị', () => {
    assert.equal(formatDate('2026-12-20T00:00:00.000Z'), '20/12/2026');
    assert.equal(formatDate(null), '');
    assert.equal(formatDate(undefined), '');
  });

  it('ngày không có thật trả chuỗi rỗng, không ném lỗi', () => {
    assert.equal(formatDate('2027-02-30'), '');
    assert.equal(formatDate('2027-13-01'), '');
  });

  it('ngày lịch yyyy-MM-dd giữ nguyên ngày ở mọi múi giờ', () => {
    const { TZ } = process.env;
    try {
      for (const zone of ['America/Los_Angeles', 'Europe/London', 'Asia/Ho_Chi_Minh']) {
        process.env.TZ = zone;
        assert.equal(formatDate('2027-01-15'), '15/01/2027', zone);
      }
    } finally {
      if (TZ === undefined) delete process.env.TZ;
      else process.env.TZ = TZ;
    }
  });
});

describe('formatCurrency', () => {
  it('định dạng tiền tệ kể cả số 0 và trả chuỗi rỗng khi thiếu giá trị', () => {
    assert.equal(formatCurrency(35000, 'USD'), '$35,000');
    assert.equal(formatCurrency(0, 'USD'), '$0');
    assert.equal(formatCurrency(null), '');
    assert.equal(formatCurrency(undefined), '');
  });
});
