import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Học bổng tương tự (B13): AI trước, AI lỗi thì luật (cùng nước / bậc / ngành), có cache theo id.
// Service giữ cache trong bộ nhớ suốt file test nên mỗi test dùng id riêng.
const scholarshipModelRef = mockService(srcUrl('models/scholarship/scholarship.model.js'));
const rankClientRef = mockService(srcUrl('services/recommend/rankClient.js'));

const { default: similarService } = await import('~/services/scholarship/similar.service.js');

const SOURCE = { id: 'src', title: 'Gốc', country: 'JP', degree: 'Master', field_of_study: 'CS' };
const CANDIDATES = [
  { id: 'khac-het', country: 'US', degree: 'PhD', field_of_study: 'Art' },
  { id: 'cung-nuoc', country: 'JP', degree: 'PhD', field_of_study: 'Art' },
  { id: 'cung-ca-ba', country: 'JP', degree: 'Master', field_of_study: 'CS' },
];

let counts;
let aiResponse;
beforeEach(() => {
  counts = { source: 0, candidates: 0, ai: 0 };
  aiResponse = { model: 'mock', results: [{ id: 'cung-nuoc', score: 0.9 }, { id: 'khac-het', score: 0.8 }] };
  scholarshipModelRef.current = {
    async findSimilarSource(id) {
      counts.source += 1;
      return { ...SOURCE, id };
    },
    async findSimilarCandidates() {
      counts.candidates += 1;
      return CANDIDATES;
    },
    async findCardsByIds(ids) {
      return ids.map(id => ({ id, title: `Thẻ ${id}` }));
    },
  };
  rankClientRef.current = {
    async similar() {
      counts.ai += 1;
      return aiResponse;
    },
  };
});

test('AI chạy: giữ đúng thứ tự AI trả, nguồn = ai', async () => {
  const result = await similarService.getSimilar('id-ai');
  assert.equal(result.source, 'ai');
  assert.deepEqual(result.items.map(card => card.id), ['cung-nuoc', 'khac-het']);
});

test('AI lỗi (null): dùng luật, nhiều điểm chung đứng trước, không chung gì thì bỏ', async () => {
  aiResponse = null;
  const result = await similarService.getSimilar('id-luat');
  assert.equal(result.source, 'rules');
  assert.deepEqual(result.items.map(card => card.id), ['cung-ca-ba', 'cung-nuoc']);
});

test('không tìm thấy / đã tắt: 404, không gọi AI', async () => {
  scholarshipModelRef.current.findSimilarSource = async function findSimilarSource() {
    return null;
  };
  await assert.rejects(similarService.getSimilar('id-khong-co'), error => error.statusCode === 404);
  assert.equal(counts.ai, 0);
});

test('cache theo id không phân biệt hoa thường; vẫn kiểm học bổng còn mở mỗi lần', async () => {
  await similarService.getSimilar('ID-CACHE');
  await similarService.getSimilar('id-cache');
  assert.equal(counts.ai, 1);
  assert.equal(counts.source, 2);
});

test('cache hết hạn thì tính lại', async () => {
  const now = Date.now();
  await similarService.getSimilar('id-het-han', now);
  await similarService.getSimilar('id-het-han', now + 2 * 60 * 60 * 1000);
  assert.equal(counts.ai, 2);
});

test('nhiều request cùng lúc cho một id chỉ tính một lần', async () => {
  const results = await Promise.all([similarService.getSimilar('id-dong-thoi'), similarService.getSimilar('id-dong-thoi')]);
  assert.equal(counts.candidates, 1);
  assert.deepEqual(results[0], results[1]);
});

test('không có ứng viên: không gọi AI, trả danh sách rỗng', async () => {
  scholarshipModelRef.current.findSimilarCandidates = async function findSimilarCandidates() {
    return [];
  };
  const result = await similarService.getSimilar('id-rong');
  assert.equal(counts.ai, 0);
  assert.deepEqual(result.items, []);
});
