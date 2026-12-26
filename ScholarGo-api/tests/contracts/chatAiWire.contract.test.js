import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';

import { mockService, srcUrl } from './helpers/mockService.js';
import { CHAT_AI_BASIC_GUIDE } from '~/constants/chat.js';

// Cả đường đi của sự kiện metrics: laptop (server HTTP giả phát lại chuỗi SSE) → chatbotClient thật → chatAiTurn.service thật → FE.
// Chỉ model và chat.service (chế độ cơ bản) là giả, như ở chatAiTurn.contract.test.js
const modelRef = mockService(srcUrl('models/chat/chatAi.model.js'));
const chatRef = mockService(srcUrl('services/chat/chat.service.js'));
const { default: chatAiTurnService } = await import('~/services/chat/chatAiTurn.service.js');

const readContract = name => fs.readFileSync(new URL(`../../../contracts/chat/${name}`, import.meta.url), 'utf8');
const LAPTOP_METRICS = JSON.parse(readContract('turnMetrics.json'));
const PAGE_METRICS = JSON.parse(readContract('turnMetricsPage.json'));
const TURN = { consented: true, conversationId: 'c1', scholarshipId: null, message: 'x', history: [], profile: null };
// Chuỗi laptop bản live gửi: như sse.ai.txt, thêm một khối metrics ngay trước done
const METRICS_BLOCK = `event: metrics\ndata: ${JSON.stringify(LAPTOP_METRICS)}\n\n`;
const LIVE_TEXT = readContract('sse.ai.txt').replace('event: done', `${METRICS_BLOCK}event: done`);

let server;
let laptopText;
let healthHits = 0;

before(async () => {
  server = http.createServer((req, res) => {
    req.resume();
    if (req.url === '/health') {
      healthHits += 1;
      res.setHeader('content-type', 'application/json');
      res.end(readContract('health.json'));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    // Cắt nhỏ: khối metrics dài phải ghép lại đúng dù bị chia qua nhiều chunk mạng
    for (let start = 0; start < laptopText.length; start += 7) res.write(laptopText.slice(start, start + 7));
    res.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  process.env.CHATBOT_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.CHATBOT_KEY = 'test-chatbot-key';
  mock.method(console, 'warn', () => {});
});

after(() => {
  server.closeAllConnections();
  server.close();
});

async function runTurn(userId, text, extra = {}) {
  laptopText = text;
  modelRef.current = { insertMessage: async () => ({ id: 'm9' }), touchConversation: async () => undefined };
  chatRef.current = { chat: async (messages, { guide }) => guide };
  const sent = [];
  const stream = { signal: new AbortController().signal, send: (event, data) => sent.push([event, data]) };

  await chatAiTurnService.run({ ...TURN, ...extra, userId }, stream);
  return sent;
}

test('laptop bản live gửi metrics trước done → FE nhận sources, metrics, done; số của laptop tới nơi nguyên vẹn', async () => {
  const sent = await runTurn('wire-1', LIVE_TEXT);

  assert.deepEqual(sent.slice(-3).map(([event]) => event), ['sources', 'metrics', 'done']);
  assert.equal(sent.filter(([event]) => event === 'metrics').length, 1);
  const [, cards] = sent.at(-3);
  const [, { serverMs, ...rest }] = sent.at(-2);
  assert.deepEqual(rest, { mode: 'ai', reason: null, basicMs: null, sources: cards.length, chatbot: LAPTOP_METRICS });
  assert.ok(Number.isInteger(serverMs) && serverMs >= 0);
  // Cùng các khóa với mẫu gửi trang chat
  assert.deepEqual(Object.keys({ serverMs, ...rest }).sort(), Object.keys(PAGE_METRICS).sort());
});

test('laptop bản cũ (đúng sse.ai.txt, không có metrics) → FE vẫn nhận metrics của Express, chatbot null', async () => {
  const sent = await runTurn('wire-2', readContract('sse.ai.txt'));

  assert.deepEqual(sent.slice(-3).map(([event]) => event), ['sources', 'metrics', 'done']);
  assert.equal(sent.at(-2)[1].chatbot, null);
  assert.equal(sent.at(-2)[1].sources, sent.at(-3)[1].length);
});

test('khối metrics không phải JSON hợp lệ (NaN) bị bỏ, lượt vẫn xong và không tự điền số', async () => {
  const broken = LIVE_TEXT.replace(METRICS_BLOCK, 'event: metrics\ndata: {"latencyMs":{"total":NaN}}\n\n');

  const sent = await runTurn('wire-3', broken);

  assert.deepEqual(sent.slice(-2).map(([event]) => event), ['metrics', 'done']);
  assert.equal(sent.at(-2)[1].chatbot, null);
});

const NOT_CONSENTED = { consented: false };
const reasonOf = sent => sent[0][1].reason;

test('chưa đồng ý, chưa cấu hình chatbot (production) → lý do offline, không gọi mạng lần nào', async t => {
  const url = process.env.CHATBOT_URL;
  delete process.env.CHATBOT_URL;
  t.after(() => { process.env.CHATBOT_URL = url; });
  const network = t.mock.method(globalThis, 'fetch');

  const sent = await runTurn('wire-4', '', NOT_CONSENTED);

  assert.equal(network.mock.callCount(), 0);
  assert.deepEqual(sent.slice(0, 2), [['mode', { mode: 'basic', reason: 'offline' }], ['token', CHAT_AI_BASIC_GUIDE.offline]]);
});

test('chưa đồng ý, laptop bật → vẫn noConsent như cũ; ba lượt cùng lúc rồi một lượt nữa trong 60 giây chỉ hỏi /health một lần', async t => {
  // Bản nhớ trạng thái (nếu test khác đã tạo) phải hết hạn trước
  const later = Date.now() + 2 * 60 * 60 * 1000;
  t.mock.method(Date, 'now', () => later);
  healthHits = 0;

  const together = await Promise.all(['wire-5', 'wire-6', 'wire-7'].map(userId => runTurn(userId, '', NOT_CONSENTED)));
  const next = await runTurn('wire-8', '', NOT_CONSENTED);

  assert.deepEqual([...together, next].map(reasonOf), Array(4).fill('noConsent'));
  assert.deepEqual(next[1], ['token', CHAT_AI_BASIC_GUIDE.noConsent]);
  assert.equal(healthHits, 1);
});
