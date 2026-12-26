import test from 'node:test';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import fs from 'node:fs';

import { mockService, srcUrl } from './helpers/mockService.js';

const modelRef = mockService(srcUrl('models/chat/chatAi.model.js'));
const chatRef = mockService(srcUrl('services/chat/chat.service.js'));
const clientRef = mockService(srcUrl('services/chat/chatbotClient.service.js'));
const { default: chatAiTurnService } = await import('~/services/chat/chatAiTurn.service.js');
const { CHAT_AI_BASIC_GUIDE } = await import('~/constants/chat.js');
const { default: RecentTurnCounter } = await import('~/utils/chat/recentTurnCounter.js');

const TURN = {
  userId: 'u1',
  consented: true,
  conversationId: 'c1',
  scholarshipId: null,
  message: 'Cái đó cần IELTS bao nhiêu?',
  history: [{ role: 'user', content: 'Chevening là gì?' }],
  profile: { gpa: 3.4 },
};
const SOURCES = [{ n: 1, title: 'Chevening', url: '/scholarships/chevening', updatedAt: null, kind: 'scholarship', scholarshipId: '9b1f0c2e-2027-4c4c-8a8a-00000000c027' }];

function fakeStream() {
  const sent = [];
  // Sự kiện metrics để riêng: số đo đổi theo từng lần chạy, các test bên dưới so nguyên chuỗi sự kiện còn lại
  const metrics = [];
  const send = (event, data) => (event === 'metrics' ? metrics : sent).push(event === 'metrics' ? data : [event, data]);
  return { sent, metrics, signal: new AbortController().signal, send };
}

function fakeModel({ failInsert = false } = {}) {
  const saved = [];
  modelRef.current = {
    insertMessage: async row => {
      if (failInsert) throw new Error('db down');
      saved.push(row);
      return { id: 'm9' };
    },
    touchConversation: async () => undefined,
  };
  return saved;
}

// Laptop giả: phát lần lượt các sự kiện rồi trả kết quả như chatbotClient thật. `online` là trạng thái getStatus trả về
function fakeChatbot(events, result = { started: true, interrupted: false }, { online = true } = {}) {
  const calls = [];
  clientRef.current = {
    getStatus: async () => ({ online, queueLength: 0 }),
    streamChat: async options => {
      calls.push(options);
      events.forEach(([event, data]) => options.onEvent(event, data));
      return result;
    },
  };
  return calls;
}

test('chế độ AI: một sự kiện mode, chuyển nguyên sự kiện, lưu câu trả lời gộp token, done kèm messageId', async () => {
  const saved = fakeModel();
  const calls = fakeChatbot([
    ['mode', 'ai'], ['step', 'understand'], ['token', 'Cần '], ['token', 'IELTS 6.5 [1].'],
    ['sources', SOURCES], ['lạ', 1], ['done', { conversationId: 'c1', intent: 'sql' }],
  ]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.deepEqual(calls[0].payload, {
    conversationId: 'c1', scholarshipId: null, message: TURN.message, history: TURN.history, profile: TURN.profile,
  });
  assert.equal(calls[0].userId, 'u1');
  assert.deepEqual(stream.sent.map(([event]) => event), ['mode', 'step', 'token', 'token', 'sources', 'done']);
  assert.deepEqual(stream.sent.at(-1), ['done', { conversationId: 'c1', intent: 'sql', messageId: 'm9' }]);
  assert.deepEqual(saved[0], {
    conversation_id: 'c1', user_id: 'u1', role: 'assistant', content: 'Cần IELTS 6.5 [1].', sources: SOURCES, mode: 'ai', incomplete: false,
  });
});

// Chế độ cơ bản theo từng lý do: sự kiện mode mang lý do, câu hướng dẫn (câu hỏi ngoài học bổng) đúng lý do
for (const { name, result, reason } of [
  { name: 'laptop tắt / quá 8 s', result: { started: false, reason: 'CHATBOT_OFFLINE' }, reason: 'offline' },
  { name: 'hàng đợi đầy (503)', result: { started: false, reason: 'CHATBOT_QUEUE_FULL' }, reason: 'busy' },
  { name: 'người dùng đóng tab trước khi laptop trả lời', result: { started: false, reason: 'CLIENT_CLOSED' }, reason: 'offline' },
]) {
  test(`${name} → chế độ cơ bản bằng chat.service regex, lý do ${reason}`, async () => {
    const saved = fakeModel();
    fakeChatbot([], result);
    let basicInput;
    chatRef.current = {
      chat: async (messages, options) => {
        basicInput = { messages, options };
        return 'Danh sách học bổng';
      },
    };
    const stream = fakeStream();

    await chatAiTurnService.run(TURN, stream);

    assert.deepEqual(basicInput.messages.at(-1), { role: 'user', content: TURN.message });
    assert.deepEqual(basicInput.options, { userId: 'u1', guide: CHAT_AI_BASIC_GUIDE[reason] });
    assert.deepEqual(stream.sent, [
      ['mode', { mode: 'basic', reason }],
      ['token', 'Danh sách học bổng'],
      ['done', { conversationId: 'c1', intent: null, messageId: 'm9' }],
    ]);
    assert.equal(saved[0].mode, 'basic');
  });
}

test('câu hướng dẫn theo lý do: chưa đồng ý mời bật AI, không lý do nào nói "nâng cấp"', () => {
  assert.match(CHAT_AI_BASIC_GUIDE.noConsent, /bật trợ lý AI/);
  assert.doesNotMatch(CHAT_AI_BASIC_GUIDE.noConsent, /tạm tắt|bận/);
  assert.match(CHAT_AI_BASIC_GUIDE.offline, /tạm tắt/);
  assert.match(CHAT_AI_BASIC_GUIDE.busy, /bận/);
  Object.values(CHAT_AI_BASIC_GUIDE).forEach(guide => assert.doesNotMatch(guide, /nâng cấp/));
});

test('laptop báo lỗi giữa chừng → chuyển sự kiện error, lưu phần đã có với incomplete=true', async () => {
  const saved = fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', 'Chevening '], ['error', { code: 'CHATBOT_INTERNAL', message: 'Lỗi khi tạo câu trả lời' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  const events = stream.sent.map(([event]) => event);
  assert.deepEqual(events, ['mode', 'token', 'error', 'done']);
  assert.equal(saved[0].content, 'Chevening ');
  assert.equal(saved[0].incomplete, true);
});

test('laptop báo LLM hết hạn mức trước chữ đầu → chế độ cơ bản lý do busy, không phát error', async () => {
  const saved = fakeModel();
  // Đúng thứ tự sự kiện của contracts/chat/sse.limited.txt
  fakeChatbot([['mode', 'ai'], ['step', 'understand'], ['error', { code: 'CHATBOT_LLM_LIMITED', message: 'x' }]]);
  let guide;
  chatRef.current = {
    chat: async (messages, options) => {
      guide = options.guide;
      return 'Danh sách học bổng';
    },
  };
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.equal(guide, CHAT_AI_BASIC_GUIDE.busy);
  assert.deepEqual(stream.sent, [
    ['mode', 'ai'],
    ['step', 'understand'],
    ['mode', { mode: 'basic', reason: 'busy' }],
    ['token', 'Danh sách học bổng'],
    ['done', { conversationId: 'c1', intent: null, messageId: 'm9' }],
  ]);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].mode, 'basic');
  assert.equal(saved[0].incomplete, false);
});

// Laptop còn nhận kết nối nhưng hỏng bên trong: người dùng vẫn phải có câu trả lời, không phải một dòng báo lỗi
for (const { name, events, result } of [
  { name: 'báo lỗi (sse.error.txt)', events: [['mode', 'ai'], ['step', 'understand'], ['error', { code: 'CHATBOT_INTERNAL', message: 'x' }]] },
  { name: 'đứt kết nối hoặc im lặng', events: [['mode', 'ai'], ['step', 'understand']], result: { started: true, interrupted: true } },
  { name: 'chỉ gửi khoảng trắng', events: [['mode', 'ai'], ['step', 'understand'], ['token', ' '], ['token', '\n '], ['done', { intent: 'rag' }]] },
  { name: 'chỉ gửi ký tự vô hình', events: [['mode', 'ai'], ['step', 'understand'], ['token', '\u200B\u2060\u00AD\u3164'], ['done', { intent: 'rag' }]] },
  { name: 'gửi khoảng trắng rồi báo lỗi', events: [['mode', 'ai'], ['step', 'understand'], ['token', '\n'], ['error', { code: 'X' }]] },
  { name: 'xong mà không có chữ', events: [['mode', 'ai'], ['step', 'understand'], ['done', { intent: 'rag' }]] },
]) {
  test(`laptop ${name} trước chữ đầu → chế độ cơ bản lý do offline, không phát error`, async () => {
    const saved = fakeModel();
    fakeChatbot(events, result);
    chatRef.current = { chat: async () => 'Danh sách học bổng' };
    const stream = fakeStream();

    await chatAiTurnService.run(TURN, stream);

    assert.deepEqual(stream.sent, [
      ['mode', 'ai'],
      ['step', 'understand'],
      ['mode', { mode: 'basic', reason: 'offline' }],
      ['token', 'Danh sách học bổng'],
      ['done', { conversationId: 'c1', intent: null, messageId: 'm9' }],
    ]);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].mode, 'basic');
    assert.equal(saved[0].incomplete, false);
  });
}

test('LLM hết hạn mức khi đã có chữ → giữ phần đã có, báo error, không trộn câu trả lời cơ bản', async () => {
  const saved = fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', 'Chevening '], ['error', { code: 'CHATBOT_LLM_LIMITED', message: 'x' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.deepEqual(stream.sent.map(([event]) => event), ['mode', 'token', 'error', 'done']);
  assert.equal(saved[0].content, 'Chevening ');
  assert.equal(saved[0].incomplete, true);
});

test('kết nối tới laptop đứt giữa chừng → phát error CHATBOT_OFFLINE, lưu incomplete', async () => {
  const saved = fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', 'Xin ']], { started: true, interrupted: true });
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  const error = stream.sent.find(([event]) => event === 'error');
  assert.equal(error[1].code, 'CHATBOT_OFFLINE');
  assert.equal(saved[0].incomplete, true);
  assert.equal(stream.sent.at(-1)[0], 'done');
});

test('lưu câu trả lời lỗi sau khi SSE đã mở → sự kiện error CHAT_STREAM_FAILED, không ném', async () => {
  fakeModel({ failInsert: true });
  fakeChatbot([['mode', 'ai'], ['token', 'x'], ['done', { intent: 'rag' }]]);
  mock.method(console, 'error', () => {});
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.equal(stream.sent.at(-2)[0], 'error');
  assert.equal(stream.sent.at(-2)[1].code, 'CHAT_STREAM_FAILED');
  assert.deepEqual(stream.sent.at(-1), ['done', { conversationId: 'c1', intent: null, messageId: null }]);
  mock.restoreAll();
});

test('nguồn từ laptop được lọc: bỏ url javascript:, kind lạ; error chỉ giữ mã, lời nhắn do Express đặt', async () => {
  const saved = fakeModel();
  const dirty = [
    ...SOURCES,
    { n: 2, title: 'x', url: 'javascript:alert(1)', kind: 'scholarship' },
    { n: 3, title: 'y', url: 'https://ok.example/a', kind: 'lạ' },
    { n: 4, title: 'z'.repeat(500), url: 'https://ok.example/b', kind: 'handbook', extra: 'bỏ' },
    { n: 5, title: 't', url: '/scholarships/a', kind: 'scholarship', officialUrl: 'https://uni.example/award',
      deadlineState: 'open', checkedAt: '2026-12-23',
      deadlines: [
        { date: '2027-01-15', kind: 'admission', appliesTo: 'Thạc sĩ', note: '', extra: 1 },
        { date: null, kind: 'scholarship', appliesTo: '', note: 'khoảng tháng 2' },
        { date: 'x', kind: 'scholarship' },
        { date: '2027-02-01', kind: 'lạ' },
      ] },
    { n: 6, title: 't', url: '/scholarships/b', kind: 'scholarship', officialUrl: 'javascript:alert(1)', deadlineState: 'lạ' },
  ];
  fakeChatbot([['token', 'A'], ['sources', dirty], ['error', { code: '<b>X</b>', message: '<script>' }], ['done', { intent: 'rag' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  const sources = stream.sent.find(([event]) => event === 'sources')[1];
  assert.deepEqual(sources.map(source => source.n), [1, 4, 5, 6]);
  assert.deepEqual(sources.map(source => source.officialUrl), [undefined, undefined, 'https://uni.example/award', undefined]);
  assert.deepEqual(sources[2].deadlines, [
    { date: '2027-01-15', kind: 'admission', appliesTo: 'Thạc sĩ', note: '' },
    { date: null, kind: 'scholarship', appliesTo: '', note: 'khoảng tháng 2' },
  ]);
  assert.deepEqual([sources[2].deadlineState, sources[2].checkedAt], ['open', '2026-12-23']);
  assert.equal('deadlineState' in sources[3], false);
  assert.equal(sources[1].title.length, 200);
  assert.equal('extra' in sources[1], false);
  assert.deepEqual(saved[0].sources, sources);
  const error = stream.sent.find(([event]) => event === 'error')[1];
  assert.equal(error.code, 'CHAT_STREAM_FAILED');
  assert.notEqual(error.message, '<script>');
});

test('chưa đồng ý dùng AI → không gọi laptop, chế độ cơ bản lý do noConsent, vẫn lưu câu trả lời', async () => {
  const saved = fakeModel();
  const calls = fakeChatbot([['token', 'không được gọi']]);
  let basicOptions;
  chatRef.current = {
    chat: async (messages, options) => {
      basicOptions = options;
      return 'Trả lời cơ bản';
    },
  };
  const stream = fakeStream();

  await chatAiTurnService.run({ ...TURN, consented: false, profile: null }, stream);

  assert.equal(calls.length, 0);
  assert.equal(basicOptions.guide, CHAT_AI_BASIC_GUIDE.noConsent);
  assert.deepEqual(stream.sent, [
    ['mode', { mode: 'basic', reason: 'noConsent' }],
    ['token', 'Trả lời cơ bản'],
    ['done', { conversationId: 'c1', intent: null, messageId: 'm9' }],
  ]);
  assert.equal(saved[0].mode, 'basic');
});

// Trang chat không mời bật trợ lý khi trợ lý tắt; câu trả lời của API cũng không được mời: bật xong người dùng vẫn chỉ nhận "đang tắt"
test('chưa đồng ý mà trợ lý đang tắt → lý do offline, câu trả lời không mời bật trợ lý', async () => {
  fakeModel();
  const calls = fakeChatbot([['token', 'không được gọi']], undefined, { online: false });
  chatRef.current = { chat: async (messages, { guide }) => guide };
  const stream = fakeStream();

  await chatAiTurnService.run({ ...TURN, consented: false, profile: null }, stream);

  assert.equal(calls.length, 0);
  assert.deepEqual(stream.sent.slice(0, 2), [
    ['mode', { mode: 'basic', reason: 'offline' }],
    ['token', CHAT_AI_BASIC_GUIDE.offline],
  ]);
  assert.doesNotMatch(CHAT_AI_BASIC_GUIDE.offline, /bật trợ lý/i);
});

// Trước đây chế độ cơ bản bỏ qua scholarshipId: khung ghi "Về: Chevening" mà câu trả lời nói về học bổng khác
for (const { name, turn, events, result, reason } of [
  { name: 'chưa đồng ý', turn: { consented: false }, reason: 'noConsent' },
  { name: 'hết lượt trong ngày', turn: { overDailyLimit: true }, reason: 'dailyLimit' },
  { name: 'laptop tắt', result: { started: false, reason: 'CHATBOT_OFFLINE' }, reason: 'offline' },
  { name: 'laptop bận', result: { started: false, reason: 'CHATBOT_QUEUE_FULL' }, reason: 'busy' },
]) {
  test(`hội thoại hỏi riêng một học bổng, chế độ cơ bản (${name}) → trả lời về đúng học bổng đó kèm thẻ nguồn`, async () => {
    const saved = fakeModel();
    fakeChatbot(events ?? [], result);
    const asked = [];
    chatRef.current = {
      answerAbout: async id => { asked.push(id); return { content: 'Chevening [1]', sources: SOURCES }; },
      chat: async () => assert.fail('không được tìm học bổng khác'),
    };
    const stream = fakeStream();

    await chatAiTurnService.run({ ...TURN, scholarshipId: SOURCES[0].scholarshipId, ...turn }, stream);

    assert.deepEqual(asked, [SOURCES[0].scholarshipId]);
    assert.deepEqual(stream.sent, [
      ['mode', { mode: 'basic', reason }],
      ['token', 'Chevening [1]'],
      ['sources', SOURCES],
      ['done', { conversationId: 'c1', intent: null, messageId: 'm9' }],
    ]);
    assert.equal(stream.metrics[0].sources, 1);
    assert.deepEqual([saved[0].mode, saved[0].content, saved[0].sources], ['basic', 'Chevening [1]', SOURCES]);
  });
}

test('học bổng đang hỏi đã đóng → vẫn không tìm học bổng khác, không phát sources rỗng', async () => {
  fakeModel();
  fakeChatbot([], { started: false, reason: 'CHATBOT_OFFLINE' });
  chatRef.current = {
    answerAbout: async () => ({ content: 'Học bổng này đã hết hạn', sources: [] }),
    chat: async () => assert.fail('không được tìm học bổng khác'),
  };
  const stream = fakeStream();

  await chatAiTurnService.run({ ...TURN, scholarshipId: SOURCES[0].scholarshipId }, stream);

  assert.deepEqual(stream.sent.map(([event]) => event), ['mode', 'token', 'done']);
  assert.deepEqual(stream.sent[1], ['token', 'Học bổng này đã hết hạn']);
});

test('đã hết lượt AI trong 24 giờ → không gọi laptop, chế độ cơ bản lý do dailyLimit', async () => {
  fakeModel();
  const calls = fakeChatbot([['token', 'không được gọi']]);
  chatRef.current = { chat: async () => 'Trả lời cơ bản' };
  const stream = fakeStream();

  await chatAiTurnService.run({ ...TURN, overDailyLimit: true }, stream);

  assert.equal(calls.length, 0);
  assert.deepEqual(stream.sent[0], ['mode', { mode: 'basic', reason: 'dailyLimit' }]);
  assert.match(CHAT_AI_BASIC_GUIDE.dailyLimit, /60 lượt hỏi AI trong 24 giờ/);
});

test('60 lượt laptop đã nhận trong 24 giờ thì hết lượt, kể cả lượt người dùng tự ngắt trước chữ đầu tiên hay hội thoại đã xóa', async () => {
  fakeModel();
  const calls = fakeChatbot([['mode', 'ai'], ['step', 'understand']], { started: true, interrupted: true });
  chatRef.current = { chat: async () => 'Trả lời cơ bản' };
  const turn = { ...TURN, userId: 'u-hay-ngat' };
  const closed = { ...fakeStream(), signal: AbortSignal.abort() };
  for (let i = 0; i < 60; i += 1) await chatAiTurnService.run(turn, closed);
  const stream = fakeStream();

  await chatAiTurnService.run(turn, stream);

  assert.equal(calls.length, 60);
  assert.deepEqual(stream.sent[0], ['mode', { mode: 'basic', reason: 'dailyLimit' }]);
});

test('lượt laptop hỏng trước chữ đầu tiên không trừ vào 60 lượt của người dùng', async () => {
  fakeModel();
  const calls = fakeChatbot([['mode', 'ai'], ['error', { code: 'CHATBOT_INTERNAL', message: 'x' }]]);
  chatRef.current = { chat: async () => 'Trả lời cơ bản' };
  const turn = { ...TURN, userId: 'u-laptop-hong' };
  for (let i = 0; i < 60; i += 1) await chatAiTurnService.run(turn, fakeStream());
  const stream = fakeStream();

  await chatAiTurnService.run(turn, stream);

  assert.equal(calls.length, 61);
  assert.deepEqual(stream.sent.at(-3), ['mode', { mode: 'basic', reason: 'offline' }]);
});

test('khoảng trắng đầu câu trả lời gửi cùng chữ đầu tiên, không mất ký tự nào', async () => {
  const saved = fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', '\n'], ['token', 'Chào'], ['token', ' '], ['token', 'bạn'], ['done', { intent: 'greeting' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  const tokens = stream.sent.filter(([event]) => event === 'token').map(([, data]) => data);
  assert.deepEqual(tokens, ['\nChào', ' ', 'bạn']);
  assert.equal(saved[0].content, '\nChào bạn');
});

test('đã có done rồi kết nối mới đứt → câu trả lời đủ, không ghi là dở dang', async () => {
  const saved = fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', 'Đủ câu.'], ['done', { intent: 'rag' }]], { started: true, interrupted: true });
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.deepEqual(stream.sent.map(([event]) => event), ['mode', 'token', 'done']);
  assert.equal(saved[0].incomplete, false);
});

test('lượt cũ hơn 24 giờ không tính nữa', () => {
  const counter = new RecentTurnCounter();
  counter.add('u1', 0);
  counter.add('u1', 1000);
  assert.equal(counter.count('u1', 24 * 3_600_000), 1);
  assert.equal(counter.count('u1', 24 * 3_600_000 + 1000), 0);
  assert.equal(counter.count('u2', 0), 0);
});

const contractUrl = name => new URL(`../../../contracts/chat/${name}`, import.meta.url);
// Git trên Windows đổi file mẫu sang CRLF khi checkout, còn SSE thật luôn dùng LF: đưa về LF trước khi so
const readContract = name => fs.readFileSync(contractUrl(name), 'utf8').replaceAll('\r\n', '\n');
const LAPTOP_METRICS = JSON.parse(readContract('turnMetrics.json'));
const PAGE_METRICS = JSON.parse(readContract('turnMetricsPage.json'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

test('chế độ AI: metrics phát một lần ngay trước done, gồm số laptop đo và thời gian Express đo', async () => {
  fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', 'Cần IELTS 6.5 [1].'], ['sources', SOURCES], ['metrics', LAPTOP_METRICS], ['done', { intent: 'sql' }]]);
  const order = [];
  const stream = { signal: new AbortController().signal, send: (event, data) => order.push([event, data]) };

  await chatAiTurnService.run(TURN, stream);

  assert.deepEqual(order.map(([event]) => event), ['mode', 'token', 'sources', 'metrics', 'done']);
  const { serverMs, ...rest } = order.at(-2)[1];
  assert.deepEqual(rest, { mode: 'ai', reason: null, basicMs: null, sources: 1, chatbot: LAPTOP_METRICS });
  assert.ok(Number.isInteger(serverMs) && serverMs >= 0);
});

test('lượt AI đủ bước phát đúng mẫu gửi trang chat (turnMetricsPage.json), chỉ khác thời gian Express đo', async () => {
  fakeModel();
  const cards = [1, 2, 3, 4].map(n => ({ ...SOURCES[0], n, url: `/scholarships/s${n}` }));
  fakeChatbot([['mode', 'ai'], ['token', 'Cần IELTS 6.5 [1].'], ['sources', cards], ['metrics', LAPTOP_METRICS], ['done', { intent: 'hybrid' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  const [payload] = stream.metrics;
  assert.deepEqual({ ...payload, serverMs: PAGE_METRICS.serverMs }, PAGE_METRICS);
  // Phần `chatbot` của mẫu gửi trang chat phải đúng là mẫu laptop gửi: hai file không được lệch nhau
  assert.deepEqual(PAGE_METRICS.chatbot, LAPTOP_METRICS);
});

test('số đo từ laptop được lọc trước khi tới FE: chữ lạ, khóa lạ, số âm, số lẻ, ngày sai đều bị bỏ', async () => {
  fakeModel();
  const dirty = {
    ...LAPTOP_METRICS,
    latencyMs: { ...LAPTOP_METRICS.latencyMs, generate: -4, '<img src=x onerror=alert(1)>': 1 },
    tokensIn: -5,
    tokensOut: 186.5,
    priceDate: '2026-02-30',
    answerBy: 'human',
    model: '<img src=x onerror=alert(1)>',
    note: '<script>alert(1)</script>',
    sources: 99,
  };
  fakeChatbot([['mode', 'ai'], ['token', 'x'], ['metrics', dirty], ['done', { intent: 'rag' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  const latencyMs = { ...LAPTOP_METRICS.latencyMs };
  delete latencyMs.generate;
  const clean = { ...LAPTOP_METRICS, latencyMs, tokensIn: null, tokensOut: null, priceDate: null, answerBy: null, model: null };
  assert.deepEqual(stream.metrics[0].chatbot, clean);
  assert.equal(/[<>]/.test(JSON.stringify(stream.metrics[0])), false);
});

test('metrics.sources là số thẻ nguồn FE thật sự nhận, sau khi Express lọc; không có thẻ thì là 0', async () => {
  fakeModel();
  const cards = [
    ...SOURCES,
    { n: 2, title: 'x', url: 'javascript:alert(1)', kind: 'scholarship' },
    { n: 3, title: 'y', url: 'https://ok.example/a', kind: 'lạ' },
  ];
  fakeChatbot([['mode', 'ai'], ['token', 'A [1].'], ['sources', cards], ['metrics', { ...LAPTOP_METRICS, sources: 3 }], ['done', { intent: 'rag' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  const [, sentCards] = stream.sent.find(([event]) => event === 'sources');
  assert.equal(sentCards.length, 1);
  assert.equal(stream.metrics[0].sources, 1);
  assert.equal('sources' in stream.metrics[0].chatbot, false);

  fakeChatbot([['mode', 'ai'], ['token', 'Không trích nguồn.'], ['done', { intent: 'rag' }]]);
  const plain = fakeStream();
  await chatAiTurnService.run(TURN, plain);
  assert.equal(plain.metrics[0].sources, 0);
});

test('laptop bản cũ không gửi metrics → chatbot null, không tự điền số', async () => {
  fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', 'x'], ['done', { intent: 'rag' }]]);
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.equal(stream.metrics.length, 1);
  assert.equal(stream.metrics[0].chatbot, null);
  assert.equal(stream.metrics[0].mode, 'ai');
});

test('chế độ cơ bản: basicMs và serverMs là thời gian đo thật của lượt này, không có số của chatbot', async () => {
  fakeModel();
  fakeChatbot([], { started: false, reason: 'CHATBOT_OFFLINE' });
  chatRef.current = {
    chat: async () => {
      await sleep(30);
      return 'Danh sách học bổng';
    },
  };
  const stream = fakeStream();
  const before = performance.now();

  await chatAiTurnService.run(TURN, stream);
  const elapsed = performance.now() - before;

  const [{ serverMs, basicMs, ...rest }] = stream.metrics;
  assert.deepEqual(rest, { mode: 'basic', reason: 'offline', sources: 0, chatbot: null });
  // Tra cứu giả chờ 30 ms (đồng hồ hẹn giờ có thể báo sớm vài ms): số đo không nhỏ hơn thế, cũng không dài hơn cả lượt
  assert.ok(Number.isInteger(basicMs) && basicMs >= 25, `basicMs ${basicMs}`);
  assert.ok(Number.isInteger(serverMs) && serverMs >= basicMs, `serverMs ${serverMs} < basicMs ${basicMs}`);
  assert.ok(serverMs <= Math.ceil(elapsed), `serverMs ${serverMs} dài hơn cả lượt (${elapsed} ms)`);
});

test('serverMs tính từ mốc controller đưa vào (options.startedAt), gồm cả phần chuẩn bị lượt trước đó', async () => {
  fakeModel();
  fakeChatbot([['mode', 'ai'], ['token', 'x'], ['done', { intent: 'rag' }]]);
  const stream = fakeStream();
  // Mốc lùi về trước 5 phút: không trùng được với thời gian chạy test hay tuổi của tiến trình
  const startedAt = performance.now() - 300_000;

  await chatAiTurnService.run(TURN, stream, { startedAt });
  const longest = performance.now() - startedAt;

  const [{ serverMs }] = stream.metrics;
  assert.ok(serverMs >= 300_000 && serverMs <= Math.ceil(longest), `serverMs ${serverMs}`);
});

test('chế độ cơ bản phát đúng chuỗi sự kiện và các khóa của mẫu contracts/chat/sse.basic.txt', async () => {
  fakeModel();
  fakeChatbot([], { started: false, reason: 'CHATBOT_OFFLINE' });
  chatRef.current = { chat: async () => 'Danh sách học bổng' };
  const order = [];
  const stream = { signal: new AbortController().signal, send: (event, data) => order.push([event, data]) };

  await chatAiTurnService.run(TURN, stream);

  const blocks = [...readContract('sse.basic.txt').matchAll(/event: (\w+)\ndata: (.+)\n\n/g)];
  const sample = blocks.map(([, event, data]) => [event, JSON.parse(data)]);
  const shapeOf = ([event, data]) => [event, typeof data === 'object' ? Object.keys(data).sort() : typeof data];
  assert.deepEqual(order.map(shapeOf), sample.map(shapeOf));
  // Phần không đổi theo lần chạy thì trùng mẫu từng giá trị
  const fixedOf = ([, { mode, reason, sources, chatbot }]) => ({ mode, reason, sources, chatbot });
  assert.deepEqual(order[0], sample[0]);
  assert.deepEqual(fixedOf(order[2]), fixedOf(sample[2]));
});

test('laptop hỏng trước chữ đầu → về chế độ cơ bản thì bỏ số đo laptop đã gửi', async () => {
  fakeModel();
  fakeChatbot([['mode', 'ai'], ['metrics', LAPTOP_METRICS], ['done', { intent: 'rag' }]]);
  chatRef.current = { chat: async () => 'Danh sách học bổng' };
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.equal(stream.metrics[0].mode, 'basic');
  assert.equal(stream.metrics[0].chatbot, null);
});

test('lưu câu trả lời lỗi → vẫn chỉ một metrics, done là sự kiện cuối', async () => {
  fakeModel({ failInsert: true });
  fakeChatbot([['mode', 'ai'], ['token', 'x'], ['done', { intent: 'rag' }]]);
  mock.method(console, 'error', () => {});
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.equal(stream.metrics.length, 1);
  assert.equal(stream.sent.at(-1)[0], 'done');
  mock.restoreAll();
});

test('tra cứu chế độ cơ bản lỗi (chưa có câu trả lời) → chỉ error rồi done, không có metrics', async () => {
  fakeModel();
  fakeChatbot([], { started: false, reason: 'CHATBOT_OFFLINE' });
  chatRef.current = {
    chat: async () => {
      throw new Error('db down');
    },
  };
  mock.method(console, 'error', () => {});
  const stream = fakeStream();

  await chatAiTurnService.run(TURN, stream);

  assert.equal(stream.metrics.length, 0);
  assert.deepEqual(stream.sent.map(([event]) => event), ['error', 'done']);
  assert.deepEqual(stream.sent.at(-1)[1], { conversationId: 'c1', intent: null, messageId: null });
  mock.restoreAll();
});
