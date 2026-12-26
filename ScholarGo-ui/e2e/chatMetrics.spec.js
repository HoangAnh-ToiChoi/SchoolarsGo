import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { E2E_USER, installMockApi } from './fixtures/mockApi.js';
import { ask, installStreamChatApi, sendEvents, toConversation } from './fixtures/streamChatApi.js';

// Đúng sự kiện `metrics` Express gửi cho trang, lấy thẳng từ mẫu hợp đồng: mẫu đổi thì bảng số đo phải được xem lại cùng lúc
const PAGE = JSON.parse(readFileSync(new URL('../../contracts/chat/turnMetricsPage.json', import.meta.url), 'utf8'));
const CREATED = '2026-12-23T03:00:00.000Z';
// Trình duyệt tự bấm giờ nên mỗi lần chạy một khác: ở đây chỉ kiểm đúng dạng "12 ms" / "1,25 s"; giá trị kiểm ở ca đồng hồ giả
const DURATION = /^(< 0,1 ms|\d+(,\d)? ms|\d+,\d\d s)$/;
// Số thẻ gửi kèm đúng bằng `sources` của mẫu: Express đếm chính những thẻ nó chuyển cho trang
const SOURCES = Array.from({ length: PAGE.sources }, (_, index) => ({
  n: index + 1,
  title: `Nguồn ${index + 1}`,
  url: `https://uni${index + 1}.example/a`,
  updatedAt: null,
  kind: 'scholarship',
  scholarshipId: `s${index + 1}`,
}));

const TURN = 'Lượt này';
const BROWSER = 'Thời gian trình duyệt đo';
const SERVER = 'Máy chủ web (Express) đo';
const SERVER_TIME = 'Từ lúc nhận câu hỏi tới khi đủ câu trả lời (chưa tính bước lưu sau đó)';
const CARDS = 'Thẻ tài liệu gửi kèm câu trả lời';
const CHATBOT_TIME = 'Thời gian chatbot đo';
const DOCS = 'Số tài liệu chatbot đếm';
const TOKENS = 'Token do API của model báo, cộng mọi lần gọi trong lượt';
const PARALLEL_NOTE = 'Ghi chú: tra cứu SQL và tìm tài liệu chạy song song, nên cộng các bước lại không ra đúng thời gian cả lượt.';
const UNDERSTAND_NOTE = 'Ghi chú: lượt này model không viết câu trả lời, token (nếu có) là của lần gọi model ở bước hiểu câu hỏi.';

const panel = (page) => page.getByRole('region', { name: 'Khung chat' });
const summaries = (page) => panel(page).locator('summary', { hasText: 'Số đo lượt này' });
const group = (page, title) => panel(page).getByRole('group', { name: title, exact: true });
const getConversations = () => [
  toConversation('c1', 'Hội thoại một', { question: 'Hỏi một', answer: 'Đáp một' }),
  toConversation('c2', 'Hội thoại hai', { question: 'Hỏi hai', answer: 'Đáp hai' }),
];
// `extra` ghi đè từng phần của mẫu, vd. { sources: 0 } hoặc { chatbot: null }
const aiMetrics = (extra) => ['metrics', { ...PAGE, ...extra }];
const basicMetrics = (extra) => ['metrics', { mode: 'basic', reason: 'offline', serverMs: 8012, basicMs: 41, sources: 0, chatbot: null, ...extra }];
const done = (messageId, intent = 'hybrid') => ['done', { conversationId: 'c1', intent, messageId }];

// Không cố định đồng hồ như chatTurns.spec.js: bảng số đo cần đồng hồ chạy để có thời gian đã chờ.
// `fakeClock`: đồng hồ vẫn chạy nhưng test tua nhanh được (page.clock.fastForward)
async function openChat(page, { path = '/chat', width = 1280, conversations = getConversations(), fakeClock = false } = {}) {
  await page.setViewportSize({ width, height: 800 });
  if (fakeClock) await page.clock.install({ time: new Date(CREATED) });
  await installMockApi(page, { authenticated: true });
  await installStreamChatApi(page, { conversations });
  await page.goto(path);
}

// Mở hội thoại một và chờ tin cũ hiện ra: lượt hỏi tiếp theo được nối vào hội thoại đã tải xong
async function openFirstConversation(page, options) {
  await openChat(page, { ...options, path: '/chat?c=c1' });
  await expect(panel(page).getByText('Đáp một')).toBeVisible();
}

/** Các dòng `[nhãn, giá trị]` của một nhóm trong bảng số đo đang mở. */
async function readRows(page, title) {
  await expect(group(page, title)).toBeVisible();
  return group(page, title)
    .locator('dl > div')
    .evaluateAll((rows) => rows.map((row) => [row.querySelector('dt').textContent, row.querySelector('dd').textContent]));
}

async function expectNoSidewaysScroll(page) {
  const list = page.getByRole('list', { name: 'Tin nhắn', exact: true });
  expect(await list.evaluate((node) => node.parentElement.scrollWidth - node.parentElement.clientWidth)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test('lượt AI có số đo: bảng hiện khi lượt xong, mở ra thấy đúng số chatbot và Express gửi, ghi rõ lớp nào đo', async ({ page }) => {
  await openFirstConversation(page);
  await ask(page, 'Học bổng Nhật nào còn hạn?', 0);
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Có một học bổng [1].'], ['sources', SOURCES], aiMetrics()]);
  await expect(panel(page).getByText('Có một học bổng')).toBeVisible();
  await expect(summaries(page)).toHaveCount(0);

  await sendEvents(page, 0, [done('c1-m2')], 'close');
  await expect(summaries(page)).toHaveCount(1);
  await expect(summaries(page)).toHaveText(/^Số đo lượt này · [\d,]+ (ms|s) · 4 thẻ tài liệu · 2\.326 token$/);
  await expect(group(page, CHATBOT_TIME)).toBeHidden();

  await summaries(page).click();
  expect(await readRows(page, TURN)).toEqual([
    ['Chế độ', 'Trợ lý AI (RAG)'],
    ['Phân loại câu hỏi', 'Kết hợp SQL và RAG'],
    ['Câu trả lời do', 'model LLM viết'],
    ['Model LLM chatbot đang dùng', 'openai/gpt-oss-120b'],
    ['Xếp hạng lại', 'tắt, giữ thứ tự truy xuất'],
    ['Bản dữ liệu', 'v2'],
  ]);
  expect(await readRows(page, SERVER)).toEqual([
    [SERVER_TIME, '3,05 s'],
    [CARDS, '4'],
  ]);
  expect(await readRows(page, CHATBOT_TIME)).toEqual([
    ['Cả lượt, gồm chờ hàng đợi', '2,90 s'],
    ['Tới chữ đầu tiên, gồm chờ hàng đợi', '2,88 s'],
    ['Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)', '0,4 ms'],
    ['Hiểu câu hỏi', '612 ms'],
    ['Tra cứu SQL', '18 ms'],
    ['Tìm tài liệu', '342 ms'],
    ['Cắt bớt tài liệu (không xếp hạng lại)', '0,1 ms'],
    ['Viết câu trả lời (model LLM)', '1,90 s'],
  ]);
  // Ghi chú là một dòng chữ dưới nhóm, không phải một dòng số đo
  await expect(group(page, CHATBOT_TIME).locator('p').last()).toHaveText(PARALLEL_NOTE);
  expect(await readRows(page, DOCS)).toEqual([
    ['Tra cứu SQL trả về', '3'],
    ['Tìm tài liệu trả về', '20'],
    ['Giữ lại sau khi cắt bớt (không xếp hạng lại)', '5'],
    ['Đưa vào bước viết câu trả lời', '6'],
  ]);
  expect(await readRows(page, TOKENS)).toEqual([
    ['Token vào', '2.140'],
    ['Token ra', '186'],
    ['Chi phí ước tính', 'khoảng 0,000838 USD (bảng giá ngày 22/12/2026)'],
  ]);
  await expect(group(page, TOKENS)).not.toContainText(UNDERSTAND_NOTE);

  const browserRows = await readRows(page, BROWSER);
  expect(browserRows.map(([label]) => label)).toEqual(['Cả lượt, từ lúc gửi tới khi xong', 'Tới chữ đầu tiên']);
  browserRows.forEach(([, value]) => expect(value).toMatch(DURATION));

  // Bảng nằm trong bong bóng câu trả lời, dưới phần nguồn
  const reply = page.locator('[data-role="assistant"]').last();
  const sourcesTop = (await reply.getByText('Nguồn', { exact: true }).boundingBox()).y;
  expect((await reply.locator('summary', { hasText: 'Số đo lượt này' }).boundingBox()).y).toBeGreaterThan(sourcesTop);
});

test('câu trả lời không trích thẻ nào: thẻ hiện dưới "Tài liệu liên quan", bảng số đo cũng không gọi các thẻ đó là nguồn', async ({ page }) => {
  await openFirstConversation(page);
  await ask(page, 'Chevening có cần điểm GMAT không?', 0);
  // Tên thẻ không có chữ "nguồn": chữ đó chỉ còn có thể đến từ tiêu đề khối thẻ hoặc từ bảng số đo
  const cards = SOURCES.map((source) => ({ ...source, title: `Học bổng ${source.n}` }));
  const events = [['mode', 'ai'], ['token', 'Mình chưa có thông tin về điểm GMAT.'], ['sources', cards], aiMetrics()];
  await sendEvents(page, 0, [...events, done('c1-m2', 'rag')], 'close');

  const reply = page.locator('[data-role="assistant"]').last();
  await expect(reply.getByText('Tài liệu liên quan', { exact: true })).toBeVisible();
  await expect(reply.getByText('Nguồn', { exact: true })).toHaveCount(0);
  await expect(summaries(page)).toHaveText(/^Số đo lượt này · [\d,]+ (ms|s) · 4 thẻ tài liệu · 2\.326 token$/);

  // Mở bảng: con số vẫn là số thẻ gửi kèm, và cả bảng không có chữ "nguồn" nào
  await summaries(page).click();
  expect(await readRows(page, SERVER)).toContainEqual([CARDS, '4']);
  await expect(reply.locator('details', { has: page.locator('summary', { hasText: 'Số đo lượt này' }) })).not.toContainText(/nguồn/i);
});

test('câu hỏi đầu tiên tạo hội thoại mới: bảng số đo vẫn hiện sau khi trang chuyển sang hội thoại vừa tạo', async ({ page }) => {
  const conversations = getConversations();
  await openChat(page, { conversations });
  await ask(page, 'Học bổng Nhật nào còn hạn?', 0);
  conversations.unshift(toConversation('n1', 'Hội thoại mới tạo', { question: 'Học bổng Nhật nào còn hạn?', answer: 'Có một học bổng.' }));
  const created = ['done', { conversationId: 'n1', intent: 'sql', messageId: 'n1-a' }];
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Có một học bổng.'], aiMetrics(), created], 'close');

  await expect(page).toHaveURL(/c=n1/);
  await expect(panel(page).getByText('Có một học bổng.')).toBeVisible();
  await expect(summaries(page)).toHaveText(/ · 4 thẻ tài liệu · 2\.326 token$/);
  await summaries(page).click();
  expect(await readRows(page, TURN)).toContainEqual(['Phân loại câu hỏi', 'Hỏi danh sách (tra cứu SQL)']);
});

test('lượt chế độ cơ bản: có lý do, thời gian Express đo và 0 thẻ tài liệu, không có dòng nào của chatbot', async ({ page }) => {
  await openFirstConversation(page);
  await ask(page, 'Học bổng Úc IELTS 6.5', 0);
  const events = [['mode', { mode: 'basic', reason: 'offline' }], ['token', 'Kết quả tra cứu sẵn có.'], basicMetrics(), done('c1-m2', null)];
  await sendEvents(page, 0, events, 'close');

  await expect(summaries(page)).toHaveText(/^Số đo lượt này · [\d,]+ (ms|s) · 0 thẻ tài liệu$/);
  await summaries(page).click();
  expect(await readRows(page, TURN)).toEqual([
    ['Chế độ', 'Chế độ cơ bản (tra cứu theo luật, không gọi model)'],
    ['Lý do', 'Trợ lý AI đang tắt — chế độ cơ bản'],
  ]);
  expect(await readRows(page, SERVER)).toEqual([
    [`${SERVER_TIME}, gồm thời gian chờ trợ lý AI nếu có`, '8,01 s'],
    ['Riêng tra cứu theo luật', '41 ms'],
    [CARDS, '0'],
  ]);
  await expect(group(page, BROWSER)).toBeVisible();
  await expect(group(page, CHATBOT_TIME)).toHaveCount(0);
  await expect(group(page, TOKENS)).toHaveCount(0);
});

test('lượt AI mà chatbot bản cũ không gửi số: nói rõ là chưa gửi, không hiện số 0 thay thế', async ({ page }) => {
  await openFirstConversation(page);
  await ask(page, 'Chevening cần gì?', 0);
  const metrics = aiMetrics({ chatbot: null, sources: 0 });
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Cần hai năm kinh nghiệm.'], metrics, done('c1-m2', 'rag')], 'close');

  await expect(summaries(page)).toHaveText(/^Số đo lượt này · [\d,]+ (ms|s) · 0 thẻ tài liệu$/);
  await summaries(page).click();
  expect(await readRows(page, TURN)).toEqual([
    ['Chế độ', 'Trợ lý AI (RAG)'],
    ['Phân loại câu hỏi', 'Hỏi cần tra tài liệu (RAG)'],
    ['Số đo của chatbot', 'chatbot chưa gửi số đo từng bước'],
  ]);
  expect(await readRows(page, SERVER)).toEqual([
    [SERVER_TIME, '3,05 s'],
    [CARDS, '0'],
  ]);
  await expect(group(page, CHATBOT_TIME)).toHaveCount(0);
  await expect(group(page, DOCS)).toHaveCount(0);
});

test('câu trả lời do code soạn rồi câu chào soạn sẵn: bảng ghi rõ model không viết, bước nào không chạy, token là của bước hiểu câu hỏi', async ({ page }) => {
  await openFirstConversation(page);

  // Lượt 1: câu hỏi danh sách, code soạn câu trả lời từ dữ liệu; chatbot bật bge và chạy trên bộ dữ liệu mặc định
  const listed = {
    ...PAGE.chatbot,
    answerBy: 'code',
    rerank: 'bge',
    dataVersion: '',
    latencyMs: { queue: 0.2, understand: 540, sql: 22.6, generate: 1.1, firstToken: 570.4, total: 590.2 },
    found: { sql: 4, context: 4 },
    tokensIn: 410,
    tokensOut: 32,
    costUsd: 0.0000812,
  };
  await ask(page, 'Liệt kê học bổng Nhật còn hạn', 0);
  const list = [['mode', 'ai'], ['token', 'Có 4 học bổng: [1], [2], [3], [4].'], ['sources', SOURCES], aiMetrics({ chatbot: listed })];
  await sendEvents(page, 0, [...list, done('c1-m2', 'sql')], 'close');
  await expect(summaries(page)).toHaveText(/ · 4 thẻ tài liệu · 442 token$/);
  await summaries(page).click();
  expect(await readRows(page, TURN)).toEqual([
    ['Chế độ', 'Trợ lý AI (RAG)'],
    ['Phân loại câu hỏi', 'Hỏi danh sách (tra cứu SQL)'],
    ['Câu trả lời do', 'code soạn từ dữ liệu tra cứu, không gọi model'],
    ['Model LLM chatbot đang dùng', 'openai/gpt-oss-120b'],
    ['Xếp hạng lại', 'bge-reranker-v2-m3'],
    ['Bản dữ liệu', 'mặc định (bản đồng bộ từ ScholarsGo)'],
  ]);
  expect(await readRows(page, CHATBOT_TIME)).toEqual([
    ['Cả lượt, gồm chờ hàng đợi', '590 ms'],
    ['Tới chữ đầu tiên, gồm chờ hàng đợi', '570 ms'],
    ['Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)', '0,2 ms'],
    ['Hiểu câu hỏi', '540 ms'],
    ['Tra cứu SQL', '23 ms'],
    ['Tìm tài liệu', 'không chạy'],
    ['Xếp hạng lại', 'không chạy'],
    ['Viết câu trả lời (code soạn, không gọi model)', '1,1 ms'],
  ]);
  await expect(group(page, CHATBOT_TIME)).not.toContainText(PARALLEL_NOTE);
  expect(await readRows(page, DOCS)).toEqual([
    ['Tra cứu SQL trả về', '4'],
    ['Tìm tài liệu trả về', 'không chạy'],
    ['Giữ lại sau xếp hạng lại', 'không chạy'],
    ['Đưa vào bước viết câu trả lời', '4'],
  ]);
  await expect(group(page, TOKENS).locator('p').last()).toHaveText(UNDERSTAND_NOTE);
  await summaries(page).click();

  // Lượt 2: câu chào, chatbot trả câu soạn sẵn; API của model không báo usage nên không có số token
  const greeted = {
    ...PAGE.chatbot,
    answerBy: 'canned',
    latencyMs: { queue: 0.3, understand: 480.2, firstToken: 481, total: 483.5 },
    found: {},
    tokensIn: null,
    tokensOut: null,
    costUsd: null,
    priceDate: null,
  };
  await ask(page, 'Chào bạn', 1);
  const metrics = aiMetrics({ chatbot: greeted, sources: 0 });
  await sendEvents(page, 1, [['mode', 'ai'], ['token', 'Chào bạn! Mình là trợ lý học bổng.'], metrics, done('c1-m4', 'greeting')], 'close');
  await expect(summaries(page)).toHaveCount(2);
  await expect(summaries(page).last()).toHaveText(/^Số đo lượt này · [\d,]+ (ms|s) · 0 thẻ tài liệu$/);
  await summaries(page).last().click();
  expect(await readRows(page, TURN)).toContainEqual(['Phân loại câu hỏi', 'Chào hỏi']);
  expect(await readRows(page, TURN)).toContainEqual(['Câu trả lời do', 'câu soạn sẵn, không gọi model']);
  expect(await readRows(page, CHATBOT_TIME)).toEqual([
    ['Cả lượt, gồm chờ hàng đợi', '484 ms'],
    ['Tới chữ đầu tiên, gồm chờ hàng đợi', '481 ms'],
    ['Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)', '0,3 ms'],
    ['Hiểu câu hỏi', '480 ms'],
    ['Tra cứu SQL', 'không chạy'],
    ['Tìm tài liệu', 'không chạy'],
    ['Cắt bớt tài liệu (không xếp hạng lại)', 'không chạy'],
    ['Viết câu trả lời', 'không chạy (câu trả lời soạn sẵn)'],
  ]);
  expect(await readRows(page, DOCS)).toContainEqual(['Đưa vào bước viết câu trả lời', 'không chạy (câu trả lời soạn sẵn)']);
  expect(await readRows(page, TOKENS)).toEqual([
    ['Token vào', 'chưa đo được'],
    ['Token ra', 'chưa đo được'],
    ['Chi phí ước tính', 'chưa đo được'],
  ]);
  await expect(group(page, TOKENS).locator('p').last()).toHaveText(UNDERSTAND_NOTE);
});

test('server không gửi sự kiện metrics (bản cũ, hoặc lượt hỏng trước khi có câu trả lời) hoặc tin đã lưu từ trước → không có bảng số đo', async ({ page }) => {
  await openFirstConversation(page);
  await ask(page, 'Chevening cần gì?', 0);
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Cần hai năm kinh nghiệm.'], done('c1-m2', 'rag')], 'close');

  await expect(panel(page).getByText('Cần hai năm kinh nghiệm.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Câu hỏi cho trợ lý' })).toBeEnabled();
  await expect(summaries(page)).toHaveCount(0);
});

// Hỏi một lượt AI có số đo. Server giả cũng lưu lượt này: lần tải lại hội thoại trả về cùng id tin trả lời với sự kiện done
async function askSavedTurn(page, conversations) {
  await ask(page, 'Học bổng Nhật nào còn hạn?', 0);
  conversations[0].messages.push(
    { id: 'c1-m1', client_message_id: null, role: 'user', content: 'Học bổng Nhật nào còn hạn?', sources: [], mode: null, incomplete: false, created_at: CREATED },
    { id: 'c1-m2', client_message_id: null, role: 'assistant', content: 'Có một học bổng.', sources: [], mode: 'ai', incomplete: false, created_at: CREATED }
  );
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Có một học bổng.'], aiMetrics(), done('c1-m2')], 'close');
  await expect(summaries(page)).toHaveCount(1);
}

const waitForReload = (page) => page.waitForResponse((response) => response.url().endsWith('/chatAi/conversations/c1'));

test('mở hội thoại khác, 6 phút sau quay lại (hội thoại tải lại từ server): bảng số đo của lượt đã hỏi vẫn còn', async ({ page }) => {
  const conversations = getConversations();
  await openFirstConversation(page, { conversations, fakeClock: true });
  await askSavedTurn(page, conversations);

  await page.getByRole('button', { name: 'Hội thoại hai', exact: false }).first().click();
  await expect(panel(page).getByText('Đáp hai')).toBeVisible();
  await expect(summaries(page)).toHaveCount(0);

  // Quá 5 phút thì cache hội thoại hết hạn: tin nhắn lấy lại từ server, bảng số đo phải khớp lại theo id tin trả lời
  await page.clock.fastForward('06:00');
  const reloaded = waitForReload(page);
  await page.getByRole('button', { name: 'Hội thoại một', exact: false }).first().click();
  await reloaded;
  await expect(panel(page).getByText('Có một học bổng.')).toBeVisible();
  await expect(summaries(page)).toHaveCount(1);
  await summaries(page).click();
  expect(await readRows(page, TOKENS)).toContainEqual(['Token vào', '2.140']);
});

test('rời trang chat hơn 5 phút rồi quay lại: cache không ai dùng đã bị dọn, số đo của phiên vẫn được giữ', async ({ page }) => {
  const conversations = getConversations();
  await openFirstConversation(page, { conversations, fakeClock: true });
  await askSavedTurn(page, conversations);

  await page.getByRole('link', { name: 'Đã lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/saved/);
  // URL đổi trước khi trang chat gỡ khỏi màn hình (trang Đã lưu còn đang nạp). Tua giờ lúc đó thì kho số đo vẫn đang có nơi
  // dùng, chưa có hẹn giờ dọn nào chạy và ca này qua dù kho có được giữ hay không: chờ trang chat gỡ hẳn rồi mới tua
  await expect(panel(page)).toHaveCount(0);
  await page.clock.fastForward('06:00');
  const reloaded = waitForReload(page);
  await page.goBack();
  await reloaded;

  await expect(panel(page).getByText('Có một học bổng.')).toBeVisible();
  await expect(summaries(page)).toHaveCount(1);
});

test('đồng hồ giả: 2 giây tới chữ đầu tiên nhìn thấy được, 5 giây tới done → hai mốc trình duyệt đo đúng từng đó, tính từ lúc gửi câu hỏi', async ({ page }) => {
  await openFirstConversation(page, { fakeClock: true });
  // Trang đã mở được một phút: số đo phải tính từ lúc gửi câu hỏi, tính từ lúc mở trang thì lệch cả phút
  await page.clock.fastForward('01:00');

  await ask(page, 'Học bổng Nhật nào còn hạn?', 0);
  await page.clock.fastForward(1000);
  // Khoảng trắng mở đầu chưa phải chữ nhìn thấy được: mốc "tới chữ đầu tiên" chưa được bấm ở giây thứ nhất
  await sendEvents(page, 0, [['mode', 'ai'], ['step', 'understand'], ['token', '\n']]);
  await page.clock.fastForward(1000);
  await sendEvents(page, 0, [['token', 'Có một '], ['token', 'học bổng.']]);
  await expect(panel(page).getByText('Có một học bổng.')).toBeVisible();
  await page.clock.fastForward(3000);
  await sendEvents(page, 0, [aiMetrics(), done('c1-m2')], 'close');

  // Giữa các lần tua đồng hồ vẫn chạy thật vài chục ms, nên số đo là 2,0x s và 5,0x s chứ không tròn 2 và 5 giây
  await expect(summaries(page)).toHaveText(/^Số đo lượt này · 5,\d s · /);
  await summaries(page).click();
  expect(await readRows(page, BROWSER)).toEqual([
    ['Cả lượt, từ lúc gửi tới khi xong', expect.stringMatching(/^5,\d\d s$/)],
    ['Tới chữ đầu tiên', expect.stringMatching(/^2,\d\d s$/)],
  ]);
});

test('đăng xuất rồi đăng nhập lại trong cùng tab, không tải lại trang: số đo của phiên trước không còn', async ({ page }) => {
  const conversations = getConversations();
  await openFirstConversation(page, { conversations });
  await askSavedTurn(page, conversations);
  // Dấu trên document hiện tại: trang mà bị tải lại thì số đo mất vì bộ nhớ bị xóa, không phải vì đăng xuất
  await page.evaluate(() => {
    window.keptDocument = true;
  });

  await page.getByRole('button', { name: 'Tài khoản' }).click();
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click();
  // Trang chat cần đăng nhập nên app tự đưa sang trang đăng nhập
  await expect(page.getByRole('heading', { name: 'Chào mừng quay lại' })).toBeVisible();
  await page.getByLabel('Email').fill(E2E_USER.email);
  await page.getByLabel('Mật khẩu').fill('MatKhauTest#2026');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByRole('link', { name: 'Hỏi AI', exact: true }).first().click();
  await page.getByRole('button', { name: 'Hội thoại một', exact: false }).first().click();

  // Tin của lượt đã hỏi vẫn về từ server, nhưng số đo của nó thuộc phiên đăng nhập trước nên không còn
  await expect(panel(page).getByText('Có một học bổng.')).toBeVisible();
  await expect(summaries(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.keptDocument)).toBe(true);
});

// Tên model dài nhất Express cho qua (80 ký tự liền nhau): giá trị dài nhất có thể tới trang
const LONG_MODEL = 'meta-llama/'.padEnd(80, 'x');

for (const width of [360, 768, 1024, 1280]) {
  test(`${width}px: mở bảng số đo của lượt AI và lượt cơ bản không làm trang cuộn ngang; dòng tóm tắt cao từ 44px`, async ({ page }) => {
    await openFirstConversation(page, { width });
    await ask(page, 'Học bổng Nhật nào còn hạn?', 0);
    const longest = aiMetrics({ chatbot: { ...PAGE.chatbot, model: LONG_MODEL } });
    await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Có một học bổng.'], longest, done('c1-m2')], 'close');
    await expect(summaries(page)).toHaveCount(1);
    await ask(page, 'Học bổng Úc IELTS 6.5', 1);
    const metrics = basicMetrics({ reason: 'dailyLimit', serverMs: 12, basicMs: 9 });
    await sendEvents(page, 1, [['mode', { mode: 'basic', reason: 'dailyLimit' }], ['token', 'Kết quả tra cứu.'], metrics, done('c1-m4', null)], 'close');
    await expect(summaries(page)).toHaveCount(2);

    for (const summary of await summaries(page).all()) {
      // Trình duyệt trả số lẻ (43.99998) tùy vị trí trên trang nên làm tròn trước khi so
      expect(Math.round((await summary.boundingBox()).height)).toBeGreaterThanOrEqual(44);
      await summary.click();
    }
    await expect(group(page, TOKENS)).toBeVisible();
    await expect(panel(page).getByText(LONG_MODEL)).toBeVisible();
    await expect(group(page, SERVER)).toHaveCount(2);

    await expectNoSidewaysScroll(page);
  });
}
