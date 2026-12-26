import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import toSafeMetrics from '~/utils/chat/toSafeMetrics.js';

const SAMPLE = JSON.parse(fs.readFileSync(new URL('../../../contracts/chat/turnMetrics.json', import.meta.url), 'utf8'));

test('mẫu của hợp đồng đi qua nguyên vẹn', () => {
  assert.deepEqual(toSafeMetrics(SAMPLE), SAMPLE);
});

test('không phải object → null', () => {
  [null, undefined, 'x', 3, [SAMPLE]].forEach(value => assert.equal(toSafeMetrics(value), null));
});

test('số sai kiểu, âm, vô hạn hoặc quá lớn → để trống, không thành 0; khóa lạ bị bỏ', () => {
  const safe = toSafeMetrics({
    latencyMs: { queue: 0, understand: '12', rag: -1, generate: Infinity, total: 9e9, firstToken: 80.5, 'lạ': 1 },
    tokensIn: null,
    tokensOut: NaN,
    costUsd: '0.1',
    found: { sql: 2, rag: 1.5e9, context: 0, khac: 3 },
    sources: 4,
    extra: 'bỏ',
  });

  // Số 0 là số đo hợp lệ (vd. không phải chờ hàng đợi), khác với "không có số"
  assert.deepEqual(safe.latencyMs, { queue: 0, firstToken: 80.5 });
  assert.deepEqual(safe.found, { sql: 2, context: 0 });
  assert.deepEqual([safe.tokensIn, safe.tokensOut, safe.costUsd], [null, null, null]);
  assert.equal('extra' in safe, false);
  // Số thẻ nguồn do Express tự đếm sau khi lọc (chatAiTurn.service), không nhận từ laptop
  assert.equal('sources' in safe, false);
});

test('số token, số tài liệu là số đếm: số lẻ bị bỏ; thời gian và chi phí thì được lẻ', () => {
  const safe = toSafeMetrics({ tokensIn: 12.5, tokensOut: 7, costUsd: 0.00012, found: { sql: 1.5, rag: 3 }, latencyMs: { total: 12.5 } });

  assert.deepEqual([safe.tokensIn, safe.tokensOut, safe.costUsd], [null, 7, 0.00012]);
  assert.deepEqual(safe.found, { rag: 3 });
  assert.deepEqual(safe.latencyMs, { total: 12.5 });
});

test('tên model, bản dữ liệu, chế độ rerank, người viết câu trả lời: chỉ nhận dạng đã biết', () => {
  const safe = toSafeMetrics({ model: '<b>x</b>', rerank: 'lạ', dataVersion: 'v'.repeat(81), answerBy: 'human' });
  assert.deepEqual([safe.model, safe.rerank, safe.dataVersion, safe.answerBy], [null, null, null, null]);

  ['llm', 'code', 'canned'].forEach(answerBy => assert.equal(toSafeMetrics({ answerBy }).answerBy, answerBy));
  assert.equal(toSafeMetrics({ answerBy: ['llm'] }).answerBy, null);
});

test('bản dữ liệu mặc định (chuỗi rỗng) giữ nguyên, không thành "không rõ"', () => {
  const safe = toSafeMetrics({ model: 'openai/gpt-oss-120b', rerank: 'bge', dataVersion: '' });
  assert.deepEqual([safe.model, safe.rerank, safe.dataVersion], ['openai/gpt-oss-120b', 'bge', '']);

  // Thiếu hẳn thì vẫn là không rõ; tên model rỗng không có nghĩa gì nên bị bỏ
  assert.equal(toSafeMetrics({}).dataVersion, null);
  assert.equal(toSafeMetrics({ model: '' }).model, null);
});

test('ngày bảng giá: phải là ngày có thật dạng YYYY-MM-DD, và chỉ đi kèm một chi phí hợp lệ', () => {
  const priceDate = value => toSafeMetrics({ costUsd: 0.001, priceDate: value }).priceDate;

  assert.equal(priceDate('2026-12-22'), '2026-12-22');
  ['2026-02-30', '22/12/2026', '2026-12-22T00:00:00Z', 20261222, null, '<b>'].forEach(value => assert.equal(priceDate(value), null));
  assert.equal(toSafeMetrics({ costUsd: null, priceDate: '2026-12-22' }).priceDate, null);
  assert.equal(toSafeMetrics({ costUsd: -1, priceDate: '2026-12-22' }).priceDate, null);
});

test('thiếu latencyMs / found → object rỗng', () => {
  const safe = toSafeMetrics({});
  assert.deepEqual([safe.latencyMs, safe.found], [{}, {}]);
});
