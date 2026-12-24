import test from 'node:test';
import assert from 'node:assert/strict';

import { getTurnMetricsView } from '~/pages/chat/helpers/getTurnMetricsView';

// Số của chatbot lấy đúng mẫu hợp đồng contracts/chat/turnMetrics.json
const CHATBOT = Object.freeze({
  latencyMs: { understand: 612.4, sql: 18.2, rag: 341.7, rerank: 0.1, generate: 1904.3, firstToken: 2876.9, total: 2901.5 },
  tokensIn: 2140,
  tokensOut: 186,
  costUsd: 0.00083826,
  found: { sql: 3, rag: 20, rerank: 5 },
  sources: 4,
  model: 'openai/gpt-oss-120b',
  rerank: 'none',
  dataVersion: 'v2',
});
const AI_ENTRY = Object.freeze({
  mode: 'ai',
  reason: null,
  serverMs: 3050,
  basicMs: null,
  chatbot: CHATBOT,
  intent: 'hybrid',
  clientMs: { firstToken: 3012.4, total: 3104.6 },
});
const BASIC_ENTRY = Object.freeze({
  mode: 'basic',
  reason: 'offline',
  serverMs: 8012,
  basicMs: 41,
  chatbot: null,
  intent: null,
  clientMs: { firstToken: 8040.2, total: 8055.9 },
});

const toChatbot = (extra) => ({ ...CHATBOT, ...extra });
const toAi = (extra) => ({ ...AI_ENTRY, ...extra });
const groupTitles = (view) => view.groups.map((group) => group.title);
const allValues = (view) => view.groups.flatMap((group) => group.rows.map((item) => item.value));

/** Giá trị của một dòng; không có nhóm hoặc dòng đó → undefined. */
function valueOf(view, title, label) {
  const group = view.groups.find((item) => item.title === title);
  return group?.rows.find((item) => item.label === label)?.value;
}

const TIME = 'Thời gian chatbot đo';
const DOCS = 'Số tài liệu chatbot đếm';
const TOKENS = 'Token do API của model báo, cộng mọi lần gọi trong lượt';
const BROWSER = 'Thời gian trình duyệt đo';
const SERVER = 'Thời gian máy chủ web (Express) đo';

test('lượt AI đủ số: mỗi nhóm ghi lớp nào đo, số đúng như sự kiện gửi', () => {
  const view = getTurnMetricsView(AI_ENTRY);

  assert.equal(view.summary, 'Số đo lượt này · 3,1 s · 4 nguồn · 2.326 token');
  assert.deepEqual(view.groups, [
    {
      title: 'Lượt này',
      rows: [
        { label: 'Chế độ', value: 'Trợ lý AI (RAG)' },
        { label: 'Phân loại câu hỏi', value: 'Kết hợp SQL và RAG' },
        { label: 'Model LLM', value: 'openai/gpt-oss-120b' },
        { label: 'Xếp hạng lại', value: 'tắt, giữ thứ tự truy xuất' },
        { label: 'Bản dữ liệu', value: 'v2' },
      ],
    },
    {
      title: BROWSER,
      rows: [
        { label: 'Cả lượt, từ lúc gửi tới khi xong', value: '3,10 s' },
        { label: 'Tới chữ đầu tiên', value: '3,01 s' },
      ],
    },
    { title: SERVER, rows: [{ label: 'Tới khi đủ câu trả lời', value: '3,05 s' }] },
    {
      title: TIME,
      rows: [
        { label: 'Cả lượt, gồm chờ hàng đợi', value: '2,90 s' },
        { label: 'Tới chữ đầu tiên', value: '2,88 s' },
        { label: 'Hiểu câu hỏi', value: '612 ms' },
        { label: 'Tra cứu SQL', value: '18 ms' },
        { label: 'Tìm tài liệu', value: '342 ms' },
        { label: 'Xếp hạng lại', value: '0,1 ms' },
        { label: 'Viết câu trả lời', value: '1,90 s' },
      ],
    },
    {
      title: DOCS,
      rows: [
        { label: 'Tra cứu SQL trả về', value: '3' },
        { label: 'Tìm tài liệu trả về', value: '20' },
        { label: 'Giữ lại sau xếp hạng lại', value: '5' },
        { label: 'Thẻ nguồn gửi kèm câu trả lời', value: '4' },
      ],
    },
    {
      title: TOKENS,
      rows: [
        { label: 'Token vào', value: '2.140' },
        { label: 'Token ra', value: '186' },
        { label: 'Chi phí ước tính', value: 'khoảng 0,000838 USD' },
      ],
    },
  ]);
});

test('lượt AI mà chatbot bản cũ không gửi số: nói rõ, không dựng dòng từng bước, tóm tắt chỉ còn số trình duyệt đo', () => {
  const view = getTurnMetricsView(toAi({ chatbot: null, intent: 'rag' }));

  assert.equal(view.summary, 'Số đo lượt này · 3,1 s');
  assert.deepEqual(groupTitles(view), ['Lượt này', BROWSER, SERVER]);
  assert.deepEqual(view.groups[0].rows, [
    { label: 'Chế độ', value: 'Trợ lý AI (RAG)' },
    { label: 'Phân loại câu hỏi', value: 'Hỏi cần tra tài liệu (RAG)' },
    { label: 'Số đo của chatbot', value: 'chatbot chưa gửi số đo từng bước' },
  ]);
  assert.equal(valueOf(view, SERVER, 'Tới khi đủ câu trả lời'), '3,05 s');
});

test('chế độ cơ bản: có lý do, thời gian Express đo và riêng phần tra cứu theo luật; không có nhóm của chatbot', () => {
  const view = getTurnMetricsView(BASIC_ENTRY);

  assert.equal(view.summary, 'Số đo lượt này · 8,1 s');
  assert.deepEqual(view.groups, [
    {
      title: 'Lượt này',
      rows: [
        { label: 'Chế độ', value: 'Chế độ cơ bản (tra cứu theo luật, không gọi model)' },
        { label: 'Lý do', value: 'Trợ lý AI đang tắt — chế độ cơ bản' },
      ],
    },
    {
      title: BROWSER,
      rows: [
        { label: 'Cả lượt, từ lúc gửi tới khi xong', value: '8,06 s' },
        { label: 'Tới chữ đầu tiên', value: '8,04 s' },
      ],
    },
    {
      title: SERVER,
      rows: [
        { label: 'Tới khi đủ câu trả lời, gồm thời gian chờ trợ lý AI nếu có', value: '8,01 s' },
        { label: 'Riêng tra cứu theo luật', value: '41 ms' },
      ],
    },
  ]);
});

test('chế độ cơ bản: mỗi lý do dùng đúng nhãn của trang chat, lý do lạ hoặc thiếu → "chưa rõ"', () => {
  const reasonOf = (reason) => valueOf(getTurnMetricsView({ ...BASIC_ENTRY, reason }), 'Lượt này', 'Lý do');

  assert.match(reasonOf('noConsent'), /chưa bật trợ lý AI/);
  assert.match(reasonOf('busy'), /đang bận/);
  assert.match(reasonOf('dailyLimit'), /hết lượt hỏi AI/);
  [null, undefined, 'toString', 'maintenance', 7].forEach((reason) => assert.equal(reasonOf(reason), 'chưa rõ'));
});

test('chế độ cơ bản không bao giờ hiện số của chatbot, kể cả khi mục có kèm', () => {
  const view = getTurnMetricsView({ ...BASIC_ENTRY, chatbot: CHATBOT });

  assert.deepEqual(groupTitles(view), ['Lượt này', BROWSER, SERVER]);
  assert.equal(view.summary, 'Số đo lượt này · 8,1 s');
});

test('xếp hạng lại: bge ghi tên model, giá trị lạ hoặc thiếu → "chưa rõ"', () => {
  const rerankOf = (rerank) => valueOf(getTurnMetricsView(toAi({ chatbot: toChatbot({ rerank }) })), 'Lượt này', 'Xếp hạng lại');

  assert.equal(rerankOf('bge'), 'bge-reranker-v2-m3');
  assert.equal(rerankOf('none'), 'tắt, giữ thứ tự truy xuất');
  [null, undefined, 'cohere', 'constructor'].forEach((rerank) => assert.equal(rerankOf(rerank), 'chưa rõ'));
});

test('câu hỏi danh sách chỉ chạy SQL: bước không chạy ghi "không chạy", không ghi 0', () => {
  const chatbot = toChatbot({
    latencyMs: { understand: 540, sql: 22.6, generate: 1200, firstToken: 1500, total: 1790 },
    found: { sql: 7 },
  });
  const view = getTurnMetricsView(toAi({ intent: 'sql', chatbot }));

  assert.equal(valueOf(view, 'Lượt này', 'Phân loại câu hỏi'), 'Hỏi danh sách (tra cứu SQL)');
  assert.equal(valueOf(view, TIME, 'Tra cứu SQL'), '23 ms');
  assert.equal(valueOf(view, TIME, 'Tìm tài liệu'), 'không chạy');
  assert.equal(valueOf(view, TIME, 'Xếp hạng lại'), 'không chạy');
  assert.equal(valueOf(view, DOCS, 'Tra cứu SQL trả về'), '7');
  assert.equal(valueOf(view, DOCS, 'Tìm tài liệu trả về'), 'không chạy');
  assert.equal(valueOf(view, DOCS, 'Giữ lại sau xếp hạng lại'), 'không chạy');
});

test('câu chào: không có bước tra cứu và bước viết, ghi rõ là câu soạn sẵn', () => {
  const chatbot = toChatbot({ latencyMs: { understand: 480.2, firstToken: 481, total: 483.5 }, found: {}, sources: 0 });
  const view = getTurnMetricsView(toAi({ intent: 'greeting', chatbot }));

  assert.equal(valueOf(view, 'Lượt này', 'Phân loại câu hỏi'), 'Chào hỏi (câu trả lời soạn sẵn)');
  assert.equal(valueOf(view, TIME, 'Hiểu câu hỏi'), '480 ms');
  assert.equal(valueOf(view, TIME, 'Tra cứu SQL'), 'không chạy');
  assert.equal(valueOf(view, TIME, 'Viết câu trả lời'), 'không chạy (câu trả lời soạn sẵn)');
  assert.equal(valueOf(view, DOCS, 'Thẻ nguồn gửi kèm câu trả lời'), '0');

  const outOfScope = getTurnMetricsView(toAi({ intent: 'outOfScope', chatbot }));
  assert.equal(valueOf(outOfScope, TIME, 'Viết câu trả lời'), 'không chạy (câu trả lời soạn sẵn)');
});

test('bước có chạy mà thiếu một trong hai số: ghi "chưa đo được" cho số thiếu, không suy ra từ số kia', () => {
  const chatbot = toChatbot({
    latencyMs: { sql: 18.2, firstToken: 2876.9 },
    found: { rag: 20 },
  });
  const view = getTurnMetricsView(toAi({ intent: 'rag', chatbot }));

  assert.equal(valueOf(view, TIME, 'Cả lượt, gồm chờ hàng đợi'), 'chưa đo được');
  assert.equal(valueOf(view, TIME, 'Hiểu câu hỏi'), 'chưa đo được');
  assert.equal(valueOf(view, TIME, 'Tìm tài liệu'), 'chưa đo được');
  assert.equal(valueOf(view, TIME, 'Viết câu trả lời'), 'chưa đo được');
  assert.equal(valueOf(view, DOCS, 'Tra cứu SQL trả về'), 'chưa đo được');
  assert.equal(valueOf(view, DOCS, 'Tìm tài liệu trả về'), '20');
});

test('số 0 thật vẫn là 0: không đổi thành chữ, không bị bỏ khỏi tóm tắt', () => {
  const chatbot = toChatbot({
    latencyMs: { ...CHATBOT.latencyMs, rerank: 0 },
    found: { sql: 0, rag: 20, rerank: 5 },
    sources: 0,
    tokensOut: 0,
    costUsd: 0,
  });
  const view = getTurnMetricsView(toAi({ chatbot }));

  assert.equal(valueOf(view, TIME, 'Xếp hạng lại'), '0 ms');
  assert.equal(valueOf(view, DOCS, 'Tra cứu SQL trả về'), '0');
  assert.equal(valueOf(view, DOCS, 'Thẻ nguồn gửi kèm câu trả lời'), '0');
  assert.equal(valueOf(view, TOKENS, 'Token ra'), '0');
  assert.equal(valueOf(view, TOKENS, 'Chi phí ước tính'), 'khoảng 0 USD');
  assert.equal(view.summary, 'Số đo lượt này · 3,1 s · 0 nguồn · 2.140 token');
});

test('token và chi phí: API không trả usage → "chưa đo được"; có token mà model không có giá → nói rõ', () => {
  const noUsage = getTurnMetricsView(toAi({ chatbot: toChatbot({ tokensIn: null, tokensOut: null, costUsd: null }) }));
  assert.equal(valueOf(noUsage, TOKENS, 'Token vào'), 'chưa đo được');
  assert.equal(valueOf(noUsage, TOKENS, 'Token ra'), 'chưa đo được');
  assert.equal(valueOf(noUsage, TOKENS, 'Chi phí ước tính'), 'chưa đo được');
  assert.equal(noUsage.summary, 'Số đo lượt này · 3,1 s · 4 nguồn');

  const noPrice = getTurnMetricsView(toAi({ chatbot: toChatbot({ costUsd: null }) }));
  assert.equal(valueOf(noPrice, TOKENS, 'Token vào'), '2.140');
  assert.equal(valueOf(noPrice, TOKENS, 'Chi phí ước tính'), 'chưa có trong bảng giá');

  // Thiếu một trong hai số token thì không cộng phần còn lại thành "tổng"
  const half = getTurnMetricsView(toAi({ chatbot: toChatbot({ tokensOut: null }) }));
  assert.equal(half.summary, 'Số đo lượt này · 3,1 s · 4 nguồn');
  assert.equal(valueOf(half, TOKENS, 'Chi phí ước tính'), 'khoảng 0,000838 USD');
});

test('tóm tắt: phần nào không có số thì bỏ, không lấy số của lớp khác thế vào', () => {
  const view = getTurnMetricsView(toAi({ clientMs: { firstToken: null, total: null }, chatbot: toChatbot({ sources: null }) }));

  assert.equal(view.summary, 'Số đo lượt này · 2.326 token');
  assert.equal(valueOf(view, BROWSER, 'Cả lượt, từ lúc gửi tới khi xong'), 'chưa đo được');
  assert.equal(valueOf(view, BROWSER, 'Tới chữ đầu tiên'), 'chưa đo được');
  assert.equal(valueOf(view, DOCS, 'Thẻ nguồn gửi kèm câu trả lời'), 'chưa đo được');

  assert.equal(getTurnMetricsView({ mode: 'basic', reason: 'busy' }).summary, 'Số đo lượt này');
});

test('giá trị lạ từ server không bao giờ được in nguyên văn hay thành NaN', () => {
  const chatbot = {
    latencyMs: { understand: '612', sql: NaN, rag: -4, rerank: Infinity, generate: null, total: {} },
    tokensIn: '2140',
    tokensOut: [186],
    costUsd: 'free',
    found: { sql: '3', rag: null },
    sources: '4',
    model: 12,
    rerank: '<b>bge</b>',
    dataVersion: null,
  };
  const view = getTurnMetricsView({ mode: 'ai', serverMs: '3050', chatbot, intent: '<img src=x>', clientMs: 'nhanh' });

  assert.equal(view.summary, 'Số đo lượt này');
  assert.equal(valueOf(view, 'Lượt này', 'Phân loại câu hỏi'), 'chưa rõ');
  assert.equal(valueOf(view, 'Lượt này', 'Model LLM'), 'chưa rõ');
  assert.equal(valueOf(view, 'Lượt này', 'Xếp hạng lại'), 'chưa rõ');
  assert.equal(valueOf(view, 'Lượt này', 'Bản dữ liệu'), 'chưa rõ');
  assert.equal(valueOf(view, SERVER, 'Tới khi đủ câu trả lời'), 'chưa đo được');
  allValues(view).forEach((value) => {
    assert.equal(typeof value, 'string');
    assert.doesNotMatch(value, /NaN|undefined|null|Infinity|object|[<>]|\d/);
  });
});

test('chế độ lạ hoặc intent trùng tên thuộc tính có sẵn của object → "chưa rõ"', () => {
  const unknownMode = getTurnMetricsView({ mode: 'turbo', serverMs: 12, chatbot: CHATBOT, clientMs: { firstToken: 5, total: 9 } });
  assert.deepEqual(groupTitles(unknownMode), ['Lượt này', BROWSER, SERVER]);
  assert.deepEqual(unknownMode.groups[0].rows, [{ label: 'Chế độ', value: 'chưa rõ' }]);
  assert.equal(valueOf(unknownMode, SERVER, 'Tới khi đủ câu trả lời'), '12 ms');

  ['constructor', '__proto__', 'toString', null, undefined, 3].forEach((intent) => {
    assert.equal(valueOf(getTurnMetricsView(toAi({ intent })), 'Lượt này', 'Phân loại câu hỏi'), 'chưa rõ');
  });
});

test('không có mục số đo → null (trang không dựng bảng)', () => {
  [undefined, null, 'ai', 42, []].forEach((entry) => assert.equal(getTurnMetricsView(entry), null));
});
