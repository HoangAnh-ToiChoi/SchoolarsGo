import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

// rankClient gọi dịch vụ AI qua fetch: thay fetch bằng bản giả, đổi env theo từng test (getRankConfig đọc env mỗi lần gọi).
// Hợp đồng: mọi lỗi (tắt, HTTP lỗi, sai hợp đồng, mạng) trả null để nơi gọi dùng cách chấm theo luật.
const { default: rankClient } = await import('~/services/recommend/rankClient.js');

const realFetch = globalThis.fetch;
let calls;
let reply;

function item(id) {
  return { id, contentHash: 'h', title: id, text: id };
}

function okJson(body) {
  return { ok: true, status: 200, json: async () => body };
}

beforeEach(() => {
  process.env.RANK_URL = 'http://ai.test/';
  process.env.RANK_KEY = 'k';
  delete process.env.RANK_ENABLED;
  calls = [];
  reply = (body) => okJson({ version: '1', model: 'mock', results: body.items.map((it, index) => ({ id: it.id, score: 1 - index / 1000 })) });
  globalThis.fetch = async function fakeFetch(url, options = {}) {
    calls.push({ url, options });
    if (url.endsWith('/health')) return { ok: true };
    return reply(JSON.parse(options.body));
  };
  mock.method(console, 'warn', () => {});
});

afterEach(() => {
  globalThis.fetch = realFetch;
  mock.restoreAll();
});

test('isEnabled: thiếu URL / khóa hoặc RANK_ENABLED=false thì tắt', () => {
  assert.equal(rankClient.isEnabled(), true);
  process.env.RANK_ENABLED = 'false';
  assert.equal(rankClient.isEnabled(), false);
  delete process.env.RANK_ENABLED;
  delete process.env.RANK_KEY;
  assert.equal(rankClient.isEnabled(), false);
});

test('rank: gửi đúng đường dẫn + khóa nội bộ, không theo redirect; trả kết quả xếp theo điểm, cắt theo limit', async () => {
  const result = await rankClient.rank({ gpa4: 3.5 }, [item('a'), item('b'), item('c')], { limit: 2 });

  assert.equal(calls[0].url, 'http://ai.test/v1/rank');
  assert.equal(calls[0].options.headers['x-internal-key'], 'k');
  assert.equal(calls[0].options.redirect, 'error');
  assert.equal(JSON.parse(calls[0].options.body).options.limit, 2);
  assert.deepEqual(result.results.map(r => r.id), ['a', 'b']);
  assert.deepEqual(result.skipped, []);
});

test('rank: hơn 200 mục thì chia lô, gửi song song rồi gộp', async () => {
  const items = Array.from({ length: 250 }, (_, index) => item(`s${index}`));
  const result = await rankClient.rank({}, items, { limit: 300 });

  assert.equal(calls.length, 2);
  assert.equal(JSON.parse(calls[0].options.body).items.length, 200);
  assert.equal(JSON.parse(calls[1].options.body).items.length, 50);
  assert.equal(result.results.length, 250);
});

test('rank: AI trả id lạ hoặc trùng thì bỏ, không chèn học bổng không gửi đi', async () => {
  reply = () => okJson({ version: '1', model: 'm', results: [{ id: 'x-la', score: 0.99 }, { id: 'a', score: 0.5 }, { id: 'a', score: 0.4 }] });
  const result = await rankClient.rank({}, [item('a')], { limit: 5 });
  assert.deepEqual(result.results, [{ id: 'a', score: 0.5 }]);
});

test('rank: AI tắt thì không gọi mạng, trả null', async () => {
  process.env.RANK_ENABLED = 'false';
  assert.equal(await rankClient.rank({}, [item('a')], { limit: 1 }), null);
  assert.equal(calls.length, 0);
});

test('rank: danh sách rỗng trả null, không gọi mạng', async () => {
  assert.equal(await rankClient.rank({}, [], { limit: 1 }), null);
  assert.equal(calls.length, 0);
});

test('rank: HTTP lỗi, sai hợp đồng hoặc lỗi mạng → null và gọi /health đánh thức', async () => {
  reply = () => ({ ok: false, status: 503 });
  assert.equal(await rankClient.rank({}, [item('a')], { limit: 1 }), null);
  assert.ok(calls.some(call => call.url === 'http://ai.test/health'));

  reply = () => okJson({ version: '2', model: 'm', results: [] });
  assert.equal(await rankClient.rank({}, [item('a')], { limit: 1 }), null);

  reply = () => {
    throw new TypeError('fetch failed');
  };
  assert.equal(await rankClient.rank({}, [item('a')], { limit: 1 }), null);
});

test('similar: gửi candidates tới /v1/similar, trả { model, results }', async () => {
  reply = (body) => okJson({ version: '1', model: 'mock', results: body.candidates.map(c => ({ id: c.id, score: 0.5 })) });
  const result = await rankClient.similar(item('goc'), [item('b'), item('a')], { limit: 6 });

  assert.equal(calls[0].url, 'http://ai.test/v1/similar');
  assert.equal(result.model, 'mock');
  assert.deepEqual(result.results.map(r => r.id), ['a', 'b']);
});
