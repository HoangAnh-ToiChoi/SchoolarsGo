import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { getChatbotMetricGroups } from '~/pages/chat/helpers/getChatbotMetricGroups';
import { getTurnMetricsView } from '~/pages/chat/helpers/getTurnMetricsView';

// Đúng mẫu hợp đồng Express → trang (sự kiện `metrics`): mẫu đổi thì test này đỏ và bảng số đo phải được xem lại cùng lúc
const PAGE = JSON.parse(readFileSync(new URL('../../../../../contracts/chat/turnMetricsPage.json', import.meta.url), 'utf8'));
const CHATBOT = PAGE.chatbot;
// Mục trong kho số đo = sự kiện `metrics` + `intent` của sự kiện `done` + thời gian trình duyệt tự đo (helpers/addTurnMetrics)
const AI_ENTRY = Object.freeze({ ...PAGE, intent: 'hybrid', clientMs: { firstToken: 3012.4, total: 3104.6 } });
const BASIC_ENTRY = Object.freeze({
  mode: 'basic',
  reason: 'offline',
  serverMs: 8012,
  basicMs: 41,
  sources: 0,
  chatbot: null,
  intent: null,
  clientMs: { firstToken: 8040.2, total: 8055.9 },
});

const TURN = 'Lượt này';
const BROWSER = 'Thời gian trình duyệt đo';
const SERVER = 'Máy chủ web (Express) đo';
const SERVER_TIME = 'Từ lúc nhận câu hỏi tới khi đủ câu trả lời (chưa tính bước lưu sau đó)';
const CARDS = 'Thẻ tài liệu gửi kèm câu trả lời';
const CHATBOT_TITLES = ['Thời gian chatbot đo', 'Số tài liệu chatbot đếm', 'Token do API của model báo, cộng mọi lần gọi trong lượt'];

const toChatbot = (extra) => ({ ...CHATBOT, ...extra });
const toAi = (extra) => ({ ...AI_ENTRY, ...extra });
const groupTitles = (view) => view.groups.map((group) => group.title);
const allValues = (view) => view.groups.flatMap((group) => group.rows.map((item) => item.value));

/** Giá trị của một dòng; không có nhóm hoặc dòng đó → undefined. */
function valueOf(view, title, label) {
  const group = view.groups.find((item) => item.title === title);
  return group?.rows.find((item) => item.label === label)?.value;
}

test('lượt AI đúng mẫu hợp đồng: mỗi nhóm ghi lớp nào đo, số đúng như sự kiện gửi, ba nhóm của chatbot nối ở cuối', () => {
  const view = getTurnMetricsView(AI_ENTRY);

  assert.equal(view.summary, 'Số đo lượt này · 3,1 s · 4 thẻ tài liệu · 2.326 token');
  assert.deepEqual(view.groups.slice(0, 3), [
    {
      title: TURN,
      rows: [
        { label: 'Chế độ', value: 'Trợ lý AI (RAG)' },
        { label: 'Phân loại câu hỏi', value: 'Kết hợp SQL và RAG' },
        { label: 'Câu trả lời do', value: 'model LLM viết' },
        { label: 'Model LLM chatbot đang dùng', value: 'openai/gpt-oss-120b' },
        { label: 'Xếp hạng lại', value: 'tắt, giữ thứ tự truy xuất' },
        { label: 'Bản dữ liệu', value: 'v2' },
      ],
      note: null,
    },
    {
      title: BROWSER,
      rows: [
        { label: 'Cả lượt, từ lúc gửi tới khi xong', value: '3,10 s' },
        { label: 'Tới chữ đầu tiên', value: '3,01 s' },
      ],
      note: null,
    },
    {
      title: SERVER,
      rows: [
        { label: SERVER_TIME, value: '3,05 s' },
        { label: CARDS, value: '4' },
      ],
      note: null,
    },
  ]);
  assert.deepEqual(view.groups.slice(3), getChatbotMetricGroups(CHATBOT, 'hybrid'));
  assert.deepEqual(groupTitles(view).slice(3), CHATBOT_TITLES);
});

test('mẫu hợp đồng không có khóa nào bảng chưa biết: đổi một giá trị ở tầng trang thì bảng đổi theo', () => {
  assert.deepEqual(Object.keys(PAGE).sort(), ['basicMs', 'chatbot', 'mode', 'reason', 'serverMs', 'sources']);
  const changed = (base, extra) => JSON.stringify(getTurnMetricsView({ ...base, ...extra })) !== JSON.stringify(getTurnMetricsView(base));

  assert.ok(changed(AI_ENTRY, { serverMs: 7777 }), 'serverMs không hiện trong bảng');
  assert.ok(changed(AI_ENTRY, { sources: 77 }), 'sources không hiện trong bảng');
  assert.ok(changed(AI_ENTRY, { mode: 'basic' }), 'mode không hiện trong bảng');
  assert.ok(changed(AI_ENTRY, { chatbot: toChatbot({ model: 'llama-khac' }) }), 'chatbot.model không hiện trong bảng');
  assert.ok(changed(AI_ENTRY, { chatbot: toChatbot({ dataVersion: 'v3' }) }), 'chatbot.dataVersion không hiện trong bảng');
  // `reason` và `basicMs` chỉ có ở chế độ cơ bản
  assert.ok(changed(BASIC_ENTRY, { reason: 'busy' }), 'reason không hiện trong bảng');
  assert.ok(changed(BASIC_ENTRY, { basicMs: 7777 }), 'basicMs không hiện trong bảng');
});

test('ai viết câu trả lời: theo lời chatbot báo; không báo thì chỉ câu chào và câu ngoài phạm vi là câu soạn sẵn, còn lại chưa rõ', () => {
  const writerOf = (answerBy, intent = 'hybrid') => valueOf(getTurnMetricsView(toAi({ intent, chatbot: toChatbot({ answerBy }) })), TURN, 'Câu trả lời do');

  assert.equal(writerOf('llm'), 'model LLM viết');
  assert.equal(writerOf('code', 'sql'), 'code soạn từ dữ liệu tra cứu, không gọi model');
  assert.equal(writerOf('canned', 'greeting'), 'câu soạn sẵn, không gọi model');
  assert.equal(writerOf(null, 'outOfScope'), 'câu soạn sẵn, không gọi model');
  [null, undefined, 'cache', 'constructor', '<b>llm</b>'].forEach((answerBy) => assert.equal(writerOf(answerBy, 'rag'), 'chưa rõ'));
});

test('phân loại câu hỏi không tự nói ai viết câu trả lời: câu chào chỉ ghi "Chào hỏi"', () => {
  const intentOf = (intent) => valueOf(getTurnMetricsView(toAi({ intent })), TURN, 'Phân loại câu hỏi');

  assert.equal(intentOf('sql'), 'Hỏi danh sách (tra cứu SQL)');
  assert.equal(intentOf('rag'), 'Hỏi cần tra tài liệu (RAG)');
  assert.equal(intentOf('greeting'), 'Chào hỏi');
  assert.equal(intentOf('outOfScope'), 'Ngoài phạm vi học bổng');
});

test('bản dữ liệu: chuỗi rỗng là bộ mặc định, có tên thì ghi tên, thiếu hoặc sai kiểu là chưa rõ', () => {
  const dataOf = (dataVersion) => valueOf(getTurnMetricsView(toAi({ chatbot: toChatbot({ dataVersion }) })), TURN, 'Bản dữ liệu');

  assert.equal(dataOf('v2'), 'v2');
  assert.equal(dataOf(''), 'mặc định (bản đồng bộ từ ScholarsGo)');
  [null, undefined, 2, {}, ['v2']].forEach((dataVersion) => assert.equal(dataOf(dataVersion), 'chưa rõ'));
});

test('xếp hạng lại: bge ghi tên model, none ghi là tắt, giá trị lạ hoặc thiếu → "chưa rõ"', () => {
  const rerankOf = (rerank) => valueOf(getTurnMetricsView(toAi({ chatbot: toChatbot({ rerank }) })), TURN, 'Xếp hạng lại');

  assert.equal(rerankOf('bge'), 'bge-reranker-v2-m3');
  assert.equal(rerankOf('none'), 'tắt, giữ thứ tự truy xuất');
  [null, undefined, 'cohere', 'constructor'].forEach((rerank) => assert.equal(rerankOf(rerank), 'chưa rõ'));
});

test('số thẻ tài liệu là số Express đếm ở tầng trang: 0 thật vẫn là 0, thiếu thì nói rõ và bỏ khỏi tóm tắt, không lấy số của chatbot', () => {
  const zero = getTurnMetricsView(toAi({ sources: 0 }));
  assert.equal(valueOf(zero, SERVER, CARDS), '0');
  assert.equal(zero.summary, 'Số đo lượt này · 3,1 s · 0 thẻ tài liệu · 2.326 token');

  // Bản chatbot cũ còn gửi `sources` trong phần của mình: không dùng, vì đó là số trước khi Express lọc thẻ
  [undefined, null, '4', 4.5, -1].forEach((sources) => {
    const view = getTurnMetricsView(toAi({ sources, chatbot: toChatbot({ sources: 9 }) }));
    assert.equal(valueOf(view, SERVER, CARDS), 'chưa đo được');
    assert.equal(view.summary, 'Số đo lượt này · 3,1 s · 2.326 token');
    assert.ok(!allValues(view).includes('9'));
  });
});

test('lượt AI mà chatbot bản cũ không gửi số: nói rõ, không dựng dòng từng bước, tóm tắt chỉ còn số trình duyệt và Express đo', () => {
  const view = getTurnMetricsView(toAi({ chatbot: null, intent: 'rag' }));

  assert.equal(view.summary, 'Số đo lượt này · 3,1 s · 4 thẻ tài liệu');
  assert.deepEqual(groupTitles(view), [TURN, BROWSER, SERVER]);
  assert.deepEqual(view.groups[0].rows, [
    { label: 'Chế độ', value: 'Trợ lý AI (RAG)' },
    { label: 'Phân loại câu hỏi', value: 'Hỏi cần tra tài liệu (RAG)' },
    { label: 'Số đo của chatbot', value: 'chatbot chưa gửi số đo từng bước' },
  ]);
  assert.equal(valueOf(view, SERVER, SERVER_TIME), '3,05 s');
});

test('chế độ cơ bản: có lý do, thời gian Express đo, riêng phần tra cứu theo luật và 0 thẻ tài liệu; không có nhóm của chatbot', () => {
  const view = getTurnMetricsView(BASIC_ENTRY);

  assert.equal(view.summary, 'Số đo lượt này · 8,1 s · 0 thẻ tài liệu');
  assert.deepEqual(view.groups, [
    {
      title: TURN,
      rows: [
        { label: 'Chế độ', value: 'Chế độ cơ bản (tra cứu theo luật, không gọi model)' },
        { label: 'Lý do', value: 'Trợ lý AI đang tắt — chế độ cơ bản' },
      ],
      note: null,
    },
    {
      title: BROWSER,
      rows: [
        { label: 'Cả lượt, từ lúc gửi tới khi xong', value: '8,06 s' },
        { label: 'Tới chữ đầu tiên', value: '8,04 s' },
      ],
      note: null,
    },
    {
      title: SERVER,
      rows: [
        { label: `${SERVER_TIME}, gồm thời gian chờ trợ lý AI nếu có`, value: '8,01 s' },
        { label: 'Riêng tra cứu theo luật', value: '41 ms' },
        { label: CARDS, value: '0' },
      ],
      note: null,
    },
  ]);
});

test('chế độ cơ bản: mỗi lý do dùng đúng nhãn của trang chat, lý do lạ hoặc thiếu → "chưa rõ"', () => {
  const reasonOf = (reason) => valueOf(getTurnMetricsView({ ...BASIC_ENTRY, reason }), TURN, 'Lý do');

  assert.match(reasonOf('noConsent'), /chưa bật trợ lý AI/);
  assert.match(reasonOf('busy'), /đang bận/);
  assert.match(reasonOf('dailyLimit'), /hết lượt hỏi AI/);
  [null, undefined, 'toString', 'maintenance', 7].forEach((reason) => assert.equal(reasonOf(reason), 'chưa rõ'));
});

test('chế độ cơ bản không bao giờ hiện số của chatbot, kể cả khi mục có kèm', () => {
  const view = getTurnMetricsView({ ...BASIC_ENTRY, chatbot: CHATBOT });

  assert.deepEqual(groupTitles(view), [TURN, BROWSER, SERVER]);
  assert.equal(view.summary, 'Số đo lượt này · 8,1 s · 0 thẻ tài liệu');
});

test('tóm tắt: phần nào không có số thì bỏ, không lấy số của lớp khác thế vào; thiếu một trong hai số token thì không cộng', () => {
  const noBrowser = getTurnMetricsView(toAi({ clientMs: { firstToken: null, total: null }, sources: null }));
  assert.equal(noBrowser.summary, 'Số đo lượt này · 2.326 token');
  assert.equal(valueOf(noBrowser, BROWSER, 'Cả lượt, từ lúc gửi tới khi xong'), 'chưa đo được');
  assert.equal(valueOf(noBrowser, BROWSER, 'Tới chữ đầu tiên'), 'chưa đo được');

  const half = getTurnMetricsView(toAi({ chatbot: toChatbot({ tokensOut: null }) }));
  assert.equal(half.summary, 'Số đo lượt này · 3,1 s · 4 thẻ tài liệu');
  const noUsage = getTurnMetricsView(toAi({ chatbot: toChatbot({ tokensIn: null, tokensOut: null, costUsd: null }) }));
  assert.equal(noUsage.summary, 'Số đo lượt này · 3,1 s · 4 thẻ tài liệu');
  const zeroOut = getTurnMetricsView(toAi({ chatbot: toChatbot({ tokensOut: 0 }) }));
  assert.equal(zeroOut.summary, 'Số đo lượt này · 3,1 s · 4 thẻ tài liệu · 2.140 token');

  assert.equal(getTurnMetricsView({ mode: 'basic', reason: 'busy' }).summary, 'Số đo lượt này');
});

test('giá trị lạ từ server không bao giờ được in nguyên văn hay thành NaN', () => {
  const chatbot = {
    latencyMs: { understand: '612', sql: NaN, rag: -4, rerank: Infinity, generate: null, total: {} },
    tokensIn: '2140',
    tokensOut: [186],
    costUsd: 'free',
    found: { sql: '3', rag: null },
    answerBy: { by: 'llm' },
    model: 12,
    rerank: '<b>bge</b>',
    dataVersion: null,
  };
  const view = getTurnMetricsView({ mode: 'ai', serverMs: '3050', sources: '4', chatbot, intent: '<img src=x>', clientMs: 'nhanh' });

  assert.equal(view.summary, 'Số đo lượt này');
  assert.equal(valueOf(view, TURN, 'Phân loại câu hỏi'), 'chưa rõ');
  assert.equal(valueOf(view, TURN, 'Câu trả lời do'), 'chưa rõ');
  assert.equal(valueOf(view, TURN, 'Model LLM chatbot đang dùng'), 'chưa rõ');
  assert.equal(valueOf(view, TURN, 'Xếp hạng lại'), 'chưa rõ');
  assert.equal(valueOf(view, TURN, 'Bản dữ liệu'), 'chưa rõ');
  assert.equal(valueOf(view, SERVER, SERVER_TIME), 'chưa đo được');
  assert.equal(valueOf(view, SERVER, CARDS), 'chưa đo được');
  allValues(view).forEach((value) => {
    assert.equal(typeof value, 'string');
    assert.doesNotMatch(value, /NaN|undefined|null|Infinity|object|[<>]|\d/);
  });
});

test('chế độ lạ hoặc intent trùng tên thuộc tính có sẵn của object → "chưa rõ"', () => {
  const unknownMode = getTurnMetricsView({ mode: 'turbo', serverMs: 12, sources: 2, chatbot: CHATBOT, clientMs: { firstToken: 5, total: 9 } });
  assert.deepEqual(groupTitles(unknownMode), [TURN, BROWSER, SERVER]);
  assert.deepEqual(unknownMode.groups[0].rows, [{ label: 'Chế độ', value: 'chưa rõ' }]);
  assert.equal(valueOf(unknownMode, SERVER, SERVER_TIME), '12 ms');
  assert.equal(valueOf(unknownMode, SERVER, CARDS), '2');

  ['constructor', '__proto__', 'toString', null, undefined, 3].forEach((intent) => {
    assert.equal(valueOf(getTurnMetricsView(toAi({ intent })), TURN, 'Phân loại câu hỏi'), 'chưa rõ');
  });
});

test('không có mục số đo → null (trang không dựng bảng)', () => {
  [undefined, null, 'ai', 42, []].forEach((entry) => assert.equal(getTurnMetricsView(entry), null));
});
