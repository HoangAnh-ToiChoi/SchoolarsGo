import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import toSafeMetrics from '~/utils/toSafeMetrics.js';

const SAMPLE = JSON.parse(fs.readFileSync(new URL('../../../contracts/chat/turnMetrics.json', import.meta.url), 'utf8'));

test('mẫu của hợp đồng đi qua nguyên vẹn', () => {
  assert.deepEqual(toSafeMetrics(SAMPLE), SAMPLE);
});

test('không phải object → null', () => {
  [null, undefined, 'x', 3, [SAMPLE]].forEach(value => assert.equal(toSafeMetrics(value), null));
});

test('số sai kiểu, âm, vô hạn hoặc quá lớn → để trống, không thành 0; khóa lạ bị bỏ', () => {
  const safe = toSafeMetrics({
    latencyMs: { understand: '12', rag: -1, generate: Infinity, total: 9e9, firstToken: 80.5, 'lạ': 1 },
    tokensIn: null,
    tokensOut: NaN,
    costUsd: '0.1',
    found: { sql: 2, rag: 1.5e9, khac: 3 },
    sources: 4,
    extra: 'bỏ',
  });

  assert.deepEqual(safe.latencyMs, { firstToken: 80.5 });
  assert.deepEqual(safe.found, { sql: 2 });
  assert.deepEqual([safe.tokensIn, safe.tokensOut, safe.costUsd, safe.sources], [null, null, null, 4]);
  assert.equal('extra' in safe, false);
});

test('tên model, bản dữ liệu, chế độ rerank: chỉ nhận dạng đã biết', () => {
  const safe = toSafeMetrics({ model: '<b>x</b>', rerank: 'lạ', dataVersion: 'v'.repeat(81) });
  assert.deepEqual([safe.model, safe.rerank, safe.dataVersion], [null, null, null]);

  const empty = toSafeMetrics({ model: 'openai/gpt-oss-120b', rerank: 'bge', dataVersion: '' });
  assert.deepEqual([empty.model, empty.rerank, empty.dataVersion], ['openai/gpt-oss-120b', 'bge', null]);
});

test('thiếu latencyMs / found → object rỗng', () => {
  const safe = toSafeMetrics({});
  assert.deepEqual([safe.latencyMs, safe.found], [{}, {}]);
});
