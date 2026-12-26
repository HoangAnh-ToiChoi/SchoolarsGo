import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Học bổng tương tự (B13): AI trước, AI lỗi thì luật (cùng nước / bậc / ngành), có cache theo id.
// Service giữ cache trong bộ nhớ suốt file test nên mỗi test dùng id riêng.
const scholarshipModelRef = mockService(srcUrl('models/scholarship/scholarship.model.js'));
const rankClientRef = mockService(srcUrl('services/recommend/rankClient.js'));

const interactionRef = mockService(srcUrl('services/interaction/interaction.service.js'));

const forYouRef = mockService(srcUrl('services/forYou/forYou.service.js'));
const savedModelRef = mockService(srcUrl('models/saved/saved.model.js'));

const { default: scholarshipService } = await import('~/services/scholarship/scholarship.service.js');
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

// ---------- services/scholarship/scholarship.service.js ----------

test('danh sách học bổng: chặn trang và số dòng, ghi lượt tìm; ghi lỗi không làm hỏng danh sách', async () => {
  const queries = [];
  const searches = [];
  scholarshipModelRef.current.findAll = async (filters, limit, offset) => { queries.push([limit, offset]); return { data: [], total: 101 }; };
  interactionRef.current = { recordSearch: async (...args) => { searches.push(args); throw new Error('DB lỗi'); } };

  const { meta } = await scholarshipService.getAll({ page: 3, limit: 999, search: 'Nhật' }, 'u1');
  assert.deepEqual(meta, { page: 3, limit: 50, total: 101, totalPages: 3 });
  assert.deepEqual(searches, [['u1', 'Nhật']]);
  await scholarshipService.getAll({ page: -1, search: 'Nhật' });
  assert.deepEqual(queries, [[50, 100], [20, 0]]);
  assert.equal(searches.length, 1, 'khách không đăng nhập thì không ghi lượt tìm');
});

// Kho giả: 25 học bổng h0…h24 đúng thứ tự, findAll cắt trang và loại id như truy vấn thật
function usePersonalizedStore(pickIds) {
  const all = Array.from({ length: 25 }, (_, i) => ({ id: `h${i}` }));
  scholarshipModelRef.current.findAll = async (filters, limit, offset, userId, excludeIds = []) => {
    const rows = all.filter((item) => !excludeIds.includes(item.id));
    return { data: rows.slice(offset, offset + limit), total: rows.length };
  };
  forYouRef.current = { getForYou: async () => ({ items: pickIds.map((id) => ({ id })) }) };
  savedModelRef.current = { countByDeadline: async () => 4 };
}

async function readAllPages(limit) {
  const pages = [];
  for (let page = 1; page <= Math.ceil(25 / limit); page += 1) {
    pages.push(await scholarshipService.getAll({ page, limit, personalized: 'true' }, 'u1'));
  }
  return pages;
}

for (const [name, picks, limit] of [
  ['phần đầu ngắn hơn một trang', ['h20', 'h3', 'h11'], 10],
  ['phần đầu vừa đúng một trang', ['h24', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h23'], 10],
  ['phần đầu dài hơn một trang', ['h24', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h23'], 4],
  ['không có học bổng hợp', [], 10],
]) {
  test(`danh sách cá nhân hóa, ${name}: phần hợp đứng đầu, không trùng không sót qua các trang`, async () => {
    usePersonalizedStore(picks);
    const pages = await readAllPages(limit);
    const ids = pages.flatMap((page) => page.data.map((item) => item.id));

    assert.deepEqual(ids.slice(0, picks.length), picks);
    assert.equal(ids.length, 25);
    assert.equal(new Set(ids).size, 25);
    for (const { meta } of pages) assert.deepEqual([meta.total, meta.expiring_saved], [25, 4]);
  });
}

test('danh sách cá nhân hóa: chấm điểm lỗi thì trả danh sách thường; khách thì không chấm', async (t) => {
  t.mock.method(console, 'error', () => {});
  usePersonalizedStore(['h9']);
  let scored = 0;
  forYouRef.current = { getForYou: async () => { scored += 1; throw new Error('DB lỗi'); } };

  const { data } = await scholarshipService.getAll({ page: 1, limit: 2, personalized: 'true' }, 'u1');
  assert.deepEqual(data.map((item) => item.id), ['h0', 'h1']);
  const guest = await scholarshipService.getAll({ page: 1, limit: 2, personalized: 'true' });
  assert.equal(guest.meta.expiring_saved, undefined);
  assert.equal(scored, 1);
});

test('chi tiết học bổng: nhận id hoặc slug; địa chỉ sai → 400, không tìm thấy → 404', async () => {
  const kinds = [];
  scholarshipModelRef.current.findByIdOrSlug = async (value, { isUuid }) => { kinds.push(isUuid); return value === 'khong-co' ? null : { id: value }; };

  await scholarshipService.getById('11111111-1111-4111-8111-111111111111');
  await scholarshipService.getById('hoc-bong-mext');
  assert.deepEqual(kinds, [true, false]);
  await assert.rejects(scholarshipService.getById('Sai Slug!'), { statusCode: 400 });
  await assert.rejects(scholarshipService.getById('khong-co'), { statusCode: 404 });
});
