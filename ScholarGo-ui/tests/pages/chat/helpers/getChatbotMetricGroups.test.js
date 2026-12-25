import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { getChatbotMetricGroups } from '~/pages/chat/helpers/getChatbotMetricGroups';

// Đúng mẫu hợp đồng laptop → Express: mẫu đổi (thêm khóa, đổi số) thì test này đỏ và bảng số đo phải được xem lại cùng lúc
const SAMPLE = JSON.parse(readFileSync(new URL('../../../../../contracts/chat/turnMetrics.json', import.meta.url), 'utf8'));

const TIME = 'Thời gian chatbot đo';
const DOCS = 'Số tài liệu chatbot đếm';
const TOKENS = 'Token do API của model báo, cộng mọi lần gọi trong lượt';
const PARALLEL_NOTE = 'Ghi chú: tra cứu SQL và tìm tài liệu chạy song song, nên cộng các bước lại không ra đúng thời gian cả lượt.';
const UNDERSTAND_NOTE = 'Ghi chú: lượt này model không viết câu trả lời, token (nếu có) là của lần gọi model ở bước hiểu câu hỏi.';

const toChatbot = (extra) => ({ ...SAMPLE, ...extra });
const omit = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
const groupOf = (groups, title) => groups.find((item) => item.title === title);
const valueOf = (groups, title, label) => groupOf(groups, title)?.rows.find((item) => item.label === label)?.value;
const labelsOf = (groups, title) => groupOf(groups, title).rows.map((item) => item.label);
const allValues = (groups) => groups.flatMap((item) => item.rows.map((line) => line.value));

test('lượt đúng mẫu hợp đồng: ba nhóm, mỗi số của mẫu hiện đúng một dòng, nhãn theo việc đã chạy', () => {
  assert.deepEqual(getChatbotMetricGroups(SAMPLE, 'hybrid'), [
    {
      title: TIME,
      rows: [
        { label: 'Cả lượt, gồm chờ hàng đợi', value: '2,90 s' },
        { label: 'Tới chữ đầu tiên, gồm chờ hàng đợi', value: '2,88 s' },
        { label: 'Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)', value: '0,4 ms' },
        { label: 'Hiểu câu hỏi', value: '612 ms' },
        { label: 'Tra cứu SQL', value: '18 ms' },
        { label: 'Tìm tài liệu', value: '342 ms' },
        { label: 'Cắt bớt tài liệu (không xếp hạng lại)', value: '0,1 ms' },
        { label: 'Viết câu trả lời (model LLM)', value: '1,90 s' },
      ],
      note: PARALLEL_NOTE,
    },
    {
      title: DOCS,
      rows: [
        { label: 'Tra cứu SQL trả về', value: '3' },
        { label: 'Tìm tài liệu trả về', value: '20' },
        { label: 'Giữ lại sau khi cắt bớt (không xếp hạng lại)', value: '5' },
        { label: 'Đưa vào bước viết câu trả lời', value: '6' },
      ],
      note: null,
    },
    {
      title: TOKENS,
      rows: [
        { label: 'Token vào', value: '2.140' },
        { label: 'Token ra', value: '186' },
        { label: 'Chi phí ước tính', value: 'khoảng 0,000838 USD (bảng giá ngày 22/12/2026)' },
      ],
      note: null,
    },
  ]);
});

test('mẫu hợp đồng không có khóa nào bảng chưa biết: đổi bất kỳ giá trị nào của mẫu thì bảng đổi theo', () => {
  assert.deepEqual(Object.keys(SAMPLE).sort(), [
    'answerBy',
    'costUsd',
    'dataVersion',
    'found',
    'latencyMs',
    'model',
    'priceDate',
    'rerank',
    'tokensIn',
    'tokensOut',
  ]);
  const baseline = JSON.stringify(getChatbotMetricGroups(SAMPLE, 'hybrid'));
  const changed = (chatbot) => JSON.stringify(getChatbotMetricGroups(chatbot, 'hybrid')) !== baseline;

  Object.keys(SAMPLE.latencyMs).forEach((key) => {
    assert.ok(changed(toChatbot({ latencyMs: { ...SAMPLE.latencyMs, [key]: 7777 } })), `latencyMs.${key} không hiện trong bảng`);
  });
  Object.keys(SAMPLE.found).forEach((key) => {
    assert.ok(changed(toChatbot({ found: { ...SAMPLE.found, [key]: 77 } })), `found.${key} không hiện trong bảng`);
  });
  // `model` và `dataVersion` hiện ở nhóm "Lượt này": kiểm ở getTurnMetricsView.test.js
  const others = { tokensIn: 77, tokensOut: 77, costUsd: 0.77, priceDate: '2027-01-05', answerBy: 'code', rerank: 'bge' };
  Object.entries(others).forEach(([key, value]) => {
    assert.ok(changed(toChatbot({ [key]: value })), `${key} không hiện trong bảng`);
  });
});

test('hàng đợi: lượt phải chờ thì hiện đúng thời gian chờ; chatbot bản cũ không gửi → "chưa đo được", không ghi 0', () => {
  const waited = getChatbotMetricGroups(toChatbot({ latencyMs: { ...SAMPLE.latencyMs, queue: 4210.6 } }), 'hybrid');
  assert.equal(valueOf(waited, TIME, 'Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)'), '4,21 s');

  const old = getChatbotMetricGroups(toChatbot({ latencyMs: omit(SAMPLE.latencyMs, 'queue') }), 'hybrid');
  assert.equal(valueOf(old, TIME, 'Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)'), 'chưa đo được');

  const none = getChatbotMetricGroups(toChatbot({ latencyMs: { ...SAMPLE.latencyMs, queue: 0 } }), 'hybrid');
  assert.equal(valueOf(none, TIME, 'Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)'), '0 ms');
});

test('xếp hạng lại: RERANK=bge gọi là xếp hạng lại, RERANK=none gọi là cắt bớt, giá trị lạ thì nói chưa rõ kiểu', () => {
  const rowsOf = (rerank) => {
    const groups = getChatbotMetricGroups(toChatbot({ rerank, latencyMs: { ...SAMPLE.latencyMs, rerank: 812.4 } }), 'hybrid');
    return [labelsOf(groups, TIME)[6], valueOf(groups, TIME, labelsOf(groups, TIME)[6]), labelsOf(groups, DOCS)[2]];
  };

  assert.deepEqual(rowsOf('bge'), ['Xếp hạng lại', '812 ms', 'Giữ lại sau xếp hạng lại']);
  assert.deepEqual(rowsOf('none'), ['Cắt bớt tài liệu (không xếp hạng lại)', '812 ms', 'Giữ lại sau khi cắt bớt (không xếp hạng lại)']);
  [null, undefined, 'cohere', 'constructor', '<b>bge</b>', 3].forEach((rerank) => {
    assert.deepEqual(rowsOf(rerank), [
      'Xếp hạng lại hoặc cắt bớt (chưa rõ kiểu)',
      '812 ms',
      'Giữ lại sau xếp hạng lại hoặc cắt bớt (chưa rõ kiểu)',
    ]);
  });
});

test('câu trả lời do code soạn: dòng thời gian ghi rõ là code, không đọc thành "model viết trong 1 ms"; token là của bước hiểu câu hỏi', () => {
  const chatbot = toChatbot({
    answerBy: 'code',
    latencyMs: { queue: 0.2, understand: 540, sql: 22.6, generate: 1.1, firstToken: 570.4, total: 590.2 },
    found: { sql: 7, context: 7 },
    tokensIn: 410,
    tokensOut: 32,
    costUsd: 0.0000812,
  });
  const groups = getChatbotMetricGroups(chatbot, 'sql');

  assert.equal(valueOf(groups, TIME, 'Viết câu trả lời (code soạn, không gọi model)'), '1,1 ms');
  assert.equal(valueOf(groups, TIME, 'Viết câu trả lời (model LLM)'), undefined);
  assert.equal(valueOf(groups, TIME, 'Tra cứu SQL'), '23 ms');
  assert.equal(valueOf(groups, TIME, 'Tìm tài liệu'), 'không chạy');
  assert.equal(valueOf(groups, TIME, 'Cắt bớt tài liệu (không xếp hạng lại)'), 'không chạy');
  assert.equal(valueOf(groups, DOCS, 'Tra cứu SQL trả về'), '7');
  assert.equal(valueOf(groups, DOCS, 'Tìm tài liệu trả về'), 'không chạy');
  assert.equal(valueOf(groups, DOCS, 'Giữ lại sau khi cắt bớt (không xếp hạng lại)'), 'không chạy');
  assert.equal(valueOf(groups, DOCS, 'Đưa vào bước viết câu trả lời'), '7');
  assert.equal(valueOf(groups, TOKENS, 'Token vào'), '410');
  assert.equal(groupOf(groups, TOKENS).note, UNDERSTAND_NOTE);
  assert.equal(groupOf(groups, TIME).note, null);
});

test('câu soạn sẵn: không có bước tra cứu và bước viết, ghi rõ vì sao; chatbot bản cũ không báo thì suy từ câu chào', () => {
  const canned = toChatbot({
    answerBy: 'canned',
    latencyMs: { queue: 0.3, understand: 480.2, firstToken: 481, total: 483.5 },
    found: {},
    tokensIn: 395,
    tokensOut: 18,
  });
  const groups = getChatbotMetricGroups(canned, 'greeting');

  assert.equal(valueOf(groups, TIME, 'Hiểu câu hỏi'), '480 ms');
  assert.equal(valueOf(groups, TIME, 'Tra cứu SQL'), 'không chạy');
  assert.equal(valueOf(groups, TIME, 'Viết câu trả lời'), 'không chạy (câu trả lời soạn sẵn)');
  assert.equal(valueOf(groups, DOCS, 'Đưa vào bước viết câu trả lời'), 'không chạy (câu trả lời soạn sẵn)');
  assert.equal(valueOf(groups, TOKENS, 'Token ra'), '18');
  assert.equal(groupOf(groups, TOKENS).note, UNDERSTAND_NOTE);

  ['greeting', 'outOfScope'].forEach((intent) => {
    const old = getChatbotMetricGroups({ ...canned, answerBy: null }, intent);
    assert.equal(valueOf(old, TIME, 'Viết câu trả lời'), 'không chạy (câu trả lời soạn sẵn)');
    assert.equal(groupOf(old, TOKENS).note, UNDERSTAND_NOTE);
  });
});

test('chatbot không báo ai viết (bản cũ) ở câu hỏi thường: nhãn trung tính, số thiếu là "chưa đo được", không có ghi chú về token', () => {
  const old = omit(SAMPLE, 'answerBy');
  const groups = getChatbotMetricGroups(old, 'rag');
  assert.equal(valueOf(groups, TIME, 'Viết câu trả lời'), '1,90 s');
  assert.equal(groupOf(groups, TOKENS).note, null);

  const latencyMs = omit(SAMPLE.latencyMs, 'generate');
  const missing = getChatbotMetricGroups({ ...old, latencyMs, found: omit(SAMPLE.found, 'context') }, 'rag');
  assert.equal(valueOf(missing, TIME, 'Viết câu trả lời'), 'chưa đo được');
  assert.equal(valueOf(missing, DOCS, 'Đưa vào bước viết câu trả lời'), 'chưa đo được');
});

test('ghi chú chạy song song: chỉ khi cả tra cứu SQL lẫn tìm tài liệu có số và loại câu hỏi là loại chatbot cho chạy cùng lúc', () => {
  const noteOf = (chatbot, intent) => groupOf(getChatbotMetricGroups(chatbot, intent), TIME).note;
  const sqlOnly = omit(SAMPLE.latencyMs, 'rag');

  assert.equal(noteOf(SAMPLE, 'hybrid'), PARALLEL_NOTE);
  assert.equal(noteOf(SAMPLE, 'rag'), PARALLEL_NOTE);
  // Câu hỏi danh sách không khớp học bổng nào: chatbot tìm tài liệu sau khi tra cứu SQL xong, hai bước chạy lần lượt
  assert.equal(noteOf(SAMPLE, 'sql'), null);
  assert.equal(noteOf(toChatbot({ latencyMs: sqlOnly }), 'hybrid'), null);
  [null, undefined, 'greeting', 'constructor'].forEach((intent) => assert.equal(noteOf(SAMPLE, intent), null));
});

test('bước có chạy mà thiếu một trong hai số: ghi "chưa đo được" cho số thiếu, không suy ra từ số kia', () => {
  const chatbot = toChatbot({ latencyMs: { sql: 18.2, firstToken: 2876.9 }, found: { rag: 20 } });
  const groups = getChatbotMetricGroups(chatbot, 'rag');

  assert.equal(valueOf(groups, TIME, 'Cả lượt, gồm chờ hàng đợi'), 'chưa đo được');
  assert.equal(valueOf(groups, TIME, 'Tới chữ đầu tiên, gồm chờ hàng đợi'), '2,88 s');
  assert.equal(valueOf(groups, TIME, 'Hiểu câu hỏi'), 'chưa đo được');
  assert.equal(valueOf(groups, TIME, 'Tra cứu SQL'), '18 ms');
  assert.equal(valueOf(groups, TIME, 'Tìm tài liệu'), 'chưa đo được');
  assert.equal(valueOf(groups, TIME, 'Viết câu trả lời (model LLM)'), 'chưa đo được');
  assert.equal(valueOf(groups, DOCS, 'Tra cứu SQL trả về'), 'chưa đo được');
  assert.equal(valueOf(groups, DOCS, 'Tìm tài liệu trả về'), '20');
  assert.equal(valueOf(groups, DOCS, 'Đưa vào bước viết câu trả lời'), 'chưa đo được');
});

test('số 0 thật vẫn là 0: không đổi thành chữ', () => {
  const chatbot = toChatbot({
    latencyMs: { ...SAMPLE.latencyMs, rerank: 0 },
    found: { sql: 0, rag: 20, rerank: 5, context: 0 },
    tokensOut: 0,
    costUsd: 0,
  });
  const groups = getChatbotMetricGroups(chatbot, 'hybrid');

  assert.equal(valueOf(groups, TIME, 'Cắt bớt tài liệu (không xếp hạng lại)'), '0 ms');
  assert.equal(valueOf(groups, DOCS, 'Tra cứu SQL trả về'), '0');
  assert.equal(valueOf(groups, DOCS, 'Đưa vào bước viết câu trả lời'), '0');
  assert.equal(valueOf(groups, TOKENS, 'Token ra'), '0');
  assert.equal(valueOf(groups, TOKENS, 'Chi phí ước tính'), 'khoảng 0 USD (bảng giá ngày 22/12/2026)');
});

test('token và chi phí: có lần gọi model không báo usage → "chưa đo được"; có token mà model không có giá → nói rõ', () => {
  const noUsage = getChatbotMetricGroups(toChatbot({ tokensIn: null, tokensOut: null, costUsd: null, priceDate: null }), 'hybrid');
  assert.equal(valueOf(noUsage, TOKENS, 'Token vào'), 'chưa đo được');
  assert.equal(valueOf(noUsage, TOKENS, 'Token ra'), 'chưa đo được');
  assert.equal(valueOf(noUsage, TOKENS, 'Chi phí ước tính'), 'chưa đo được');

  const noPrice = getChatbotMetricGroups(toChatbot({ costUsd: null, priceDate: null }), 'hybrid');
  assert.equal(valueOf(noPrice, TOKENS, 'Token vào'), '2.140');
  assert.equal(valueOf(noPrice, TOKENS, 'Chi phí ước tính'), 'chưa có trong bảng giá');

  // Số token lẻ là dữ liệu hỏng: không làm tròn thành số đếm, cũng không coi là "có token" để nói về bảng giá
  const broken = getChatbotMetricGroups(toChatbot({ tokensIn: 2140.5, costUsd: null }), 'hybrid');
  assert.equal(valueOf(broken, TOKENS, 'Token vào'), 'chưa đo được');
  assert.equal(valueOf(broken, TOKENS, 'Chi phí ước tính'), 'chưa đo được');
});

test('ngày bảng giá: đi kèm chi phí ước tính; thiếu hoặc sai dạng thì nói chưa rõ ngày, không in nguyên văn', () => {
  const costOf = (extra) => valueOf(getChatbotMetricGroups(toChatbot(extra), 'hybrid'), TOKENS, 'Chi phí ước tính');

  assert.equal(costOf({ priceDate: '2027-01-05' }), 'khoảng 0,000838 USD (bảng giá ngày 05/01/2027)');
  [null, undefined, '2026-02-30', '22/12/2026', '<i>2026-12-22</i>', 20261222].forEach((priceDate) => {
    assert.equal(costOf({ priceDate }), 'khoảng 0,000838 USD (chưa rõ ngày bảng giá)');
  });
  // Không có chi phí thì không nhắc tới bảng giá, dù server có gửi ngày
  assert.equal(costOf({ tokensIn: null, tokensOut: null, costUsd: null }), 'chưa đo được');
});

test('giá trị lạ từ chatbot không bao giờ được in nguyên văn hay thành NaN', () => {
  const chatbot = {
    latencyMs: { queue: '0.4', understand: '612', sql: NaN, rag: -4, rerank: Infinity, generate: null, total: {} },
    tokensIn: '2140',
    tokensOut: [186],
    costUsd: 'free',
    priceDate: '<img src=x>',
    found: { sql: '3', rag: null, rerank: 2.5, context: '6' },
    answerBy: '<b>llm</b>',
    rerank: '<b>bge</b>',
  };
  const groups = getChatbotMetricGroups(chatbot, '<img src=x>');

  allValues(groups).forEach((value) => {
    assert.equal(typeof value, 'string');
    assert.doesNotMatch(value, /NaN|undefined|null|Infinity|object|[<>]|\d/);
  });
  groups.flatMap((item) => item.rows.map((line) => line.label)).forEach((label) => assert.doesNotMatch(label, /[<>]|undefined|null/));
});

test('thiếu hẳn latencyMs và found (chatbot gửi object rỗng): mọi dòng vẫn có chữ, không ném lỗi', () => {
  const groups = getChatbotMetricGroups({}, null);

  assert.deepEqual(
    groups.map((item) => item.title),
    [TIME, DOCS, TOKENS]
  );
  assert.equal(valueOf(groups, TIME, 'Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)'), 'chưa đo được');
  assert.equal(valueOf(groups, TIME, 'Tra cứu SQL'), 'không chạy');
  assert.equal(valueOf(groups, DOCS, 'Tra cứu SQL trả về'), 'không chạy');
  assert.equal(valueOf(groups, TOKENS, 'Chi phí ước tính'), 'chưa đo được');
});
