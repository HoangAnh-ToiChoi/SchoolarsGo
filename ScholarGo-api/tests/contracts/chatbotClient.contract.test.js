import { test, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

// chatbotClient gọi laptop qua fetch: dựng server HTTP giả của laptop ngay trong test (không mạng ngoài, không chờ thật).
// Hợp đồng: contracts/chat/ (bản chép từ chatbot/, giữ nguyên từng byte)
const { default: chatbotClient } = await import('~/services/chat/chatbotClient.service.js');

const CONTRACT = new URL('../../../contracts/chat/', import.meta.url);
const readContract = name => fs.readFileSync(new URL(name, CONTRACT), 'utf8');
const { CHAT_AI_WAIT } = await import('~/constants/chat.js');
const KEY = 'test-chatbot-key';
const USER = '11111111-1111-4111-8111-111111111111';

let server;
let baseUrl;
let handler;
let healthHits;

before(async () => {
  server = http.createServer((req, res) => handler(req, res));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  process.env.CHATBOT_URL = `${baseUrl}/`;
  process.env.CHATBOT_KEY = KEY;
  healthHits = 0;
  handler = (req, res) => {
    healthHits += 1;
    res.setHeader('content-type', 'application/json');
    res.end(readContract('health.json'));
  };
  mock.method(console, 'warn', () => {});
});

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

// Kiểm chữ ký đúng như chatbot/api/auth.py
function verifySignature(req, body) {
  const timestamp = req.headers['x-timestamp'];
  const digest = createHash('sha256').update(body).digest('hex');
  const expected = createHmac('sha256', KEY).update(`${timestamp}.${req.headers['x-user-id']}.${digest}`).digest('hex');
  return req.headers['x-signature'] === expected && Math.abs(Date.now() / 1000 - Number(timestamp)) <= 60;
}

function sseHandler(text, { chunkSize = 7 } = {}) {
  return async (req, res) => {
    req.body = await readBody(req);
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    // Cắt nhỏ để kiểm ghép sự kiện bị chia giữa các chunk mạng
    for (let start = 0; start < text.length; start += chunkSize) res.write(text.slice(start, start + chunkSize));
    res.end();
  };
}

// Đúng tỉ lệ hạn chờ thật (CHAT_AI_WAIT) nhưng nhanh gấp `speed` lần, để test chạy trong vài trăm ms
function scaledLimits(speed) {
  return Object.fromEntries(Object.entries(CHAT_AI_WAIT).map(([name, ms]) => [name, ms / speed]));
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function collect(options = {}) {
  const events = [];
  const payload = JSON.parse(readContract('chatRequest.json'));
  const result = await chatbotClient.streamChat({ userId: USER, payload, onEvent: (event, data) => events.push([event, data]), ...options });
  return { result, events };
}

test('getStatus: đọc /health, cache 60 s, hết hạn thì hỏi lại', async () => {
  const now = Date.now() + 10 * 60 * 1000;

  assert.deepEqual(await chatbotClient.getStatus({ now }), { online: true, queueLength: 0 });
  await chatbotClient.getStatus({ now: now + 30 * 1000 });
  assert.equal(healthHits, 1);
  await chatbotClient.getStatus({ now: now + 61 * 1000 });
  assert.equal(healthHits, 2);
});

test('getStatus: ký /health với body rỗng để laptop làm ấm model, không gửi id người dùng', async () => {
  let signed;
  let caller;
  handler = (req, res) => {
    signed = verifySignature(req, Buffer.alloc(0));
    caller = req.headers['x-user-id'];
    res.setHeader('content-type', 'application/json');
    res.end(readContract('health.json'));
  };

  const status = await chatbotClient.getStatus({ now: Date.now() + 30 * 60 * 1000 });

  assert.equal(status.online, true);
  assert.equal(signed, true);
  assert.equal(caller, 'express-health');
});

test('getStatus: nhiều người mở /chat cùng lúc khi hết cache → chỉ một request /health', async () => {
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  handler = async (req, res) => {
    healthHits += 1;
    await hold;
    res.setHeader('content-type', 'application/json');
    res.end(readContract('health.json'));
  };

  const now = Date.now() + 90 * 60 * 1000;
  const calls = Array.from({ length: 3 }, () => chatbotClient.getStatus({ now }));
  release();

  assert.deepEqual(await Promise.all(calls), Array(3).fill({ online: true, queueLength: 0 }));
  assert.equal(healthHits, 1);
});

test('getStatus: thiếu CHATBOT_URL / CHATBOT_KEY thì offline, không gọi mạng', async () => {
  delete process.env.CHATBOT_KEY;

  assert.deepEqual(await chatbotClient.getStatus({ now: Date.now() + 60 * 60 * 1000 }), { online: false, queueLength: 0 });
  assert.equal(healthHits, 0);
});

test('streamChat online: ký HMAC đúng, gửi đúng body, chuyển đủ sự kiện của sse.ai.txt', async () => {
  let request;
  const respond = sseHandler(readContract('sse.ai.txt'));
  handler = async (req, res) => {
    request = req;
    await respond(req, res);
  };

  const { result, events } = await collect();

  assert.deepEqual(result, { started: true, interrupted: false });
  assert.equal(request.url, '/v1/chat');
  assert.equal(verifySignature(request, request.body), true);
  assert.equal(request.headers['ngrok-skip-browser-warning'], 'true');
  assert.deepEqual(JSON.parse(request.body), JSON.parse(readContract('chatRequest.json')));
  assert.deepEqual(events[0], ['mode', 'ai']);
  assert.equal(events.filter(([name]) => name === 'token').length, 14);
  assert.equal(events.find(([name]) => name === 'sources')[1][0].scholarshipId !== undefined, true);
  assert.equal(events.at(-1)[0], 'done');
});

test('streamChat offline (không kết nối được) → chưa bắt đầu, lý do CHATBOT_OFFLINE, cache thành offline', async () => {
  process.env.CHATBOT_URL = 'http://127.0.0.1:9';

  const { result, events } = await collect();

  assert.deepEqual(result, { started: false, reason: 'CHATBOT_OFFLINE' });
  assert.equal(events.length, 0);
  assert.deepEqual(await chatbotClient.getStatus(), { online: false, queueLength: 0 });
});

// Laptop giả trả lời cả hai đường: /health (đếm số lần gọi) và /v1/chat
function laptopHandler({ ok, chat }) {
  return (req, res) => {
    if (req.url !== '/health') return chat(req, res);
    healthHits += 1;
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ ...JSON.parse(readContract('health.json')), ok }));
  };
}

const queueFull = (req, res) => res.writeHead(503).end();

// Trang hỏi lại trạng thái ngay khi lượt hỏi cho kết quả khác điều nó đang giữ: bản nhớ "đang tắt" không được trả lời thay laptop đang chạy
for (const { name, ok, chat, online } of [
  { name: 'laptop vừa bật lại', ok: true, chat: sseHandler(readContract('sse.ai.txt')), online: true },
  { name: 'laptop bật lại, hàng đợi đầy (503)', ok: true, chat: queueFull, online: true },
  // Chatbot phát `mode` trước khi đụng tới Postgres, Qdrant: có sự kiện đầu chưa phải là trợ lý dùng được
  { name: 'laptop trả lời mà chưa sẵn sàng (/health báo ok: false)', ok: false, chat: sseHandler(readContract('sse.error.txt')), online: false },
]) {
  test(`đang nhớ là tắt, ${name} → lần hỏi trạng thái kế tiếp gọi lại /health, online=${online}`, async () => {
    process.env.CHATBOT_URL = 'http://127.0.0.1:9';
    await collect();
    process.env.CHATBOT_URL = baseUrl;
    handler = laptopHandler({ ok, chat });
    assert.equal((await chatbotClient.getStatus()).online, false);
    assert.equal(healthHits, 0);

    let duringTurn;
    await collect({ onEvent: () => { duringTurn ??= chatbotClient.getStatus(); } });

    assert.equal((await (duringTurn ?? chatbotClient.getStatus())).online, online);
    await chatbotClient.getStatus();
    assert.equal(healthHits, 1);
  });
}

test('đang nhớ là bật → lượt hỏi giữ nguyên bản nhớ, không gọi thêm /health', async () => {
  handler = laptopHandler({ ok: true, chat: sseHandler(readContract('sse.ai.txt')) });
  await chatbotClient.getStatus({ now: Date.now() + 24 * 60 * 60 * 1000 });
  assert.equal(healthHits, 1);

  await collect();

  assert.equal((await chatbotClient.getStatus()).online, true);
  assert.equal(healthHits, 1);
});

test('streamChat 503 hàng đợi đầy → chưa bắt đầu, lý do CHATBOT_QUEUE_FULL', async () => {
  handler = (req, res) => {
    res.writeHead(503, { 'content-type': 'application/json' });
    res.end('{"error":{"code":"CHATBOT_QUEUE_FULL","message":"Hàng đợi đã đầy"}}');
  };

  const { result } = await collect();

  assert.deepEqual(result, { started: false, reason: 'CHATBOT_QUEUE_FULL' });
});

test('streamChat quá hạn chưa có sự kiện đầu → hủy, chưa bắt đầu (timeout nhỏ, không chờ 8 s)', async () => {
  handler = (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
  };

  const { result } = await collect({ limits: { ...CHAT_AI_WAIT, startMs: 50 } });

  assert.deepEqual(result, { started: false, reason: 'CHATBOT_OFFLINE' });
});

test('streamChat LLM hết hạn mức (sse.limited.txt) → chuyển mã CHATBOT_LLM_LIMITED cho nơi gọi', async () => {
  handler = sseHandler(readContract('sse.limited.txt'));

  const { result, events } = await collect();

  assert.deepEqual(result, { started: true, interrupted: false });
  assert.equal(events.at(-1)[0], 'error');
  assert.equal(events.at(-1)[1].code, 'CHATBOT_LLM_LIMITED');
});

test('streamChat lỗi giữa chừng (sự kiện error của sse.error.txt) → chuyển nguyên sự kiện error', async () => {
  handler = sseHandler(readContract('sse.error.txt'));

  const { result, events } = await collect();

  assert.deepEqual(result, { started: true, interrupted: false });
  assert.deepEqual(events.at(-1), ['error', { code: 'CHATBOT_INTERNAL', message: 'Lỗi khi tạo câu trả lời' }]);
});

test('streamChat kết nối đứt giữa chừng → started + interrupted, giữ các sự kiện đã nhận', async () => {
  handler = (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: mode\ndata: "ai"\n\nevent: token\ndata: "Xin "\n\n');
    setTimeout(() => res.destroy(), 20);
  };

  const { result, events } = await collect();

  assert.deepEqual(result, { started: true, interrupted: true });
  assert.deepEqual(events, [['mode', 'ai'], ['token', 'Xin ']]);
});

test('streamChat đã bắt đầu rồi không nhận thêm byte nào quá hạn im lặng → started + interrupted, không treo', async () => {
  handler = (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: mode\ndata: "ai"\n\n');
  };

  const { result, events } = await collect({ limits: scaledLimits(100) });

  assert.deepEqual(result, { started: true, interrupted: true });
  assert.deepEqual(events, [['mode', 'ai']]);
});

// Đo với hạn chờ 30 s thật thì treo mãi vì bộ nhớ được dọn giữa chừng, 50 ms thì không: phải ép dọn mới bắt được lỗi
test('streamChat im lặng và bộ nhớ được dọn giữa chừng → vẫn ngắt đúng giờ', { timeout: 5000 }, async () => {
  setFlagsFromString('--expose-gc');
  const collectGarbage = runInNewContext('gc');
  handler = (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: mode\ndata: "ai"\n\n');
    setTimeout(collectGarbage, 50);
    setTimeout(collectGarbage, 150);
  };

  const { result } = await collect({ limits: scaledLimits(25) });

  assert.deepEqual(result, { started: true, interrupted: true });
});

// Laptop đang nạp lại model hoặc chờ LLM: chưa có sự kiện mới nhưng vẫn gửi dòng chú thích `: ping`
function pingHandler({ pings, ending }) {
  return async (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: mode\ndata: "ai"\n\n');
    for (let index = 0; index < pings; index += 1) {
      await new Promise(resolve => setTimeout(resolve, 50));
      res.write(': ping\n\n');
    }
    res.end(ending);
  };
}

test('streamChat laptop còn ping → chờ tiếp, ping không thành sự kiện', async () => {
  handler = pingHandler({ pings: 8, ending: 'event: token\ndata: "x"\n\n' });

  const { result, events } = await collect({ limits: scaledLimits(25) });

  assert.deepEqual(result, { started: true, interrupted: false });
  assert.deepEqual(events, [['mode', 'ai'], ['token', 'x']]);
});

test('streamChat còn ping nhưng quá hạn mà chưa có chữ nào → started + interrupted', async () => {
  handler = pingHandler({ pings: 20, ending: '' });

  const { result } = await collect({ limits: { ...CHAT_AI_WAIT, totalMs: 200 } });

  assert.deepEqual(result, { started: true, interrupted: true });
});

test('streamChat đã có chữ thì mỗi sự kiện tính lại hạn chờ: câu trả lời dài vẫn chạy hết', async () => {
  handler = async (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    for (let index = 0; index < 5; index += 1) {
      res.write('event: token\ndata: "x"\n\n');
      await new Promise(resolve => setTimeout(resolve, 60));
    }
    res.end();
  };

  const { result, events } = await collect({ limits: { ...CHAT_AI_WAIT, totalMs: 200 } });

  assert.deepEqual(result, { started: true, interrupted: false });
  assert.equal(events.length, 5);
});

test('streamChat người dùng đóng tab trước khi laptop trả lời → CLIENT_CLOSED, không đánh dấu laptop tắt', async () => {
  handler = (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
  };
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 20);

  const { result } = await collect({ signal: controller.signal });

  assert.deepEqual(result, { started: false, reason: 'CLIENT_CLOSED' });
});

// Các kịch bản đo được 13,2 s, 14,2 s và 36,2 s ở bản b874fb3, chạy nhanh gấp 20 lần. `script` = [mốc giây, chuỗi gửi]
const SPEED = 20;
const pingsUntil = seconds => Array.from({ length: Math.floor(seconds / 2) }, (_, i) => [(i + 1) * 2, ': ping\n\n']);
const step = name => `event: step\ndata: "${name}"\n\n`;

function scriptHandler(script) {
  return async (req, res) => {
    const startedAt = performance.now();
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: mode\ndata: "ai"\n\n');
    for (const [seconds, text] of script) {
      await sleep((seconds * 1000) / SPEED - (performance.now() - startedAt));
      if (res.destroyed) return;
      res.write(text);
    }
  };
}

for (const { name, script, from, to } of [
  { name: 'chết ngay sau sự kiện đầu', script: [], from: 7.5, to: 9.6 },
  { name: 'có bước ở giây 5 rồi chết', script: [...pingsUntil(4), [5, step('generate')]], from: 7.5, to: 9.6 },
  { name: 'ping tới giây 6 rồi chết', script: pingsUntil(7), from: 8.3, to: 9.8 },
  { name: 'còn ping mà LLM treo', script: pingsUntil(60), from: 29, to: 32 },
  { name: 'mỗi 7 giây một bước, có ping', script: [...pingsUntil(60), [7, step('understand')], [14, step('retrieve')], [21, step('rerank')], [28, step('generate')]].sort(([a], [b]) => a - b), from: 29, to: 32 },
]) {
  test(`hạn chờ: laptop ${name} → bỏ cuộc trong ${from}–${to} s kể từ lúc gửi`, async () => {
    handler = scriptHandler(script);
    const startedAt = performance.now();

    const { result } = await collect({ limits: scaledLimits(SPEED) });

    const seconds = ((performance.now() - startedAt) * SPEED) / 1000;
    assert.deepEqual(result, { started: true, interrupted: true });
    assert.ok(seconds >= from && seconds <= to, `bỏ cuộc sau ${seconds.toFixed(1)} s`);
  });
}

test('hạn chờ: laptop chậm nhưng còn ping, chữ đầu tiên ở giây 26 → vẫn nhận đủ câu trả lời', async () => {
  handler = scriptHandler([...pingsUntil(25), [26, 'event: token\ndata: "Đủ câu."\n\n'], [27, 'event: done\ndata: {"intent":"rag"}\n\n']]);

  const { result, events } = await collect({ limits: scaledLimits(SPEED) });

  assert.deepEqual(result, { started: true, interrupted: false });
  assert.deepEqual(events.map(([event]) => event), ['mode', 'token', 'done']);
});

test('hạn chờ: chữ đầu tiên đã tới thì chờ im lặng 8 s, không cắt sớm câu đang viết', async () => {
  handler = scriptHandler([[6, 'event: token\ndata: "Đang "\n\n'], [12, 'event: token\ndata: "viết"\n\n'], [13, 'event: done\ndata: {}\n\n']]);

  const { result } = await collect({ limits: scaledLimits(SPEED) });

  assert.deepEqual(result, { started: true, interrupted: false });
});

test('hạn chờ: mỗi lần đổi vị trí trong hàng đợi thì tính lại 30 s', async () => {
  const queue = position => `event: queue\ndata: {"position":${position}}\n\n`;
  const events = [[1, queue(2)], [20, queue(1)], [40, step('understand')], [60, 'event: token\ndata: "x"\n\n'], [61, 'event: done\ndata: {}\n\n']];
  handler = scriptHandler([...pingsUntil(60), ...events].sort(([a], [b]) => a - b));

  const { result } = await collect({ limits: scaledLimits(SPEED) });

  assert.deepEqual(result, { started: true, interrupted: false });
});

test('streamChat nhận done mà laptop chưa đóng kết nối → xong ngay, không chờ hết hạn im lặng', async () => {
  handler = (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: token\ndata: "x"\n\nevent: done\ndata: {"intent":"rag"}\n\n');
  };
  const startedAt = performance.now();

  const { result } = await collect();

  assert.deepEqual(result, { started: true, interrupted: false });
  assert.ok(performance.now() - startedAt < 1000);
});
