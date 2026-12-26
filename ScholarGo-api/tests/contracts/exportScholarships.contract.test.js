// Đặc tả dòng xuất của scripts/exportScholarships.js (nguồn dữ liệu tạm cho chatbot RAG)
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  EXPORT_COLUMNS,
  parseSince,
  toExportRow,
  toJsonl,
} from '../../scripts/exportScholarships.js';

const dbRow = {
  id: 'a1',
  slug: 'chevening-2027',
  title: 'Chevening',
  provider: 'FCDO',
  country: 'United Kingdom',
  amount: '18000.00',
  min_gpa: '3.20',
  min_ielts: '6.5',
  deadline: '2027-11-05',
  is_active: true,
  updated_at: '2026-12-01T10:00:00Z',
  password_hash: 'không được xuất',
};

describe('exportScholarships — dòng xuất', () => {
  it('chỉ có cột công khai, đúng thứ tự, thiếu cột thì null', () => {
    const row = toExportRow(dbRow);
    assert.deepEqual(Object.keys(row), EXPORT_COLUMNS);
    assert.equal(row.password_hash, undefined);
    assert.equal(row.summary, null);
  });

  it('numeric pg (chuỗi) thành số, null giữ null', () => {
    const row = toExportRow({ ...dbRow, amount: null });
    assert.equal(row.amount, null);
    assert.equal(row.min_gpa, 3.2);
    assert.equal(row.min_ielts, 6.5);
  });

  it('giữ nguyên ngày hạn dạng YYYY-MM-DD', () => {
    assert.equal(toExportRow(dbRow).deadline, '2027-11-05');
  });

  it('JSONL: mỗi dòng một JSON, có xuống dòng cuối; rỗng thì chuỗi rỗng', () => {
    const text = toJsonl([dbRow, { ...dbRow, id: 'a2' }]);
    const lines = text.split('\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[2], '');
    assert.equal(JSON.parse(lines[1]).id, 'a2');
    assert.equal(toJsonl([]), '');
  });

  it('--since đổi sang UTC không múi giờ, sai định dạng thì báo lỗi', () => {
    assert.equal(parseSince(undefined), null);
    assert.equal(parseSince('2026-12-01T07:00:00+07:00'), '2026-12-01T00:00:00.000');
    assert.throws(() => parseSince('hôm qua'), /không phải thời điểm hợp lệ/);
  });
});
