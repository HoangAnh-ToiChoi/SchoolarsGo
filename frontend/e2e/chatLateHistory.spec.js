import { expect, test } from '@playwright/test';

import { installMockApi } from './fixtures/mockApi.js';
import { ask, createGate, installStreamChatApi, sendEvents, toConversation, toMessage } from './fixtures/streamChatApi.js';

// Mở một hội thoại cũ rồi hỏi ngay, trả lời xong trước khi lịch sử về: thứ người dùng vừa thấy không được biến mất
const NOW = '2026-12-23T03:00:00Z';
const TITLE = 'Hội thoại một';
const QUESTION = 'Câu vừa hỏi';
const ANSWER = 'Trả lời vừa xong';
// React Query thử lại lần tải hỏng hai lần, sau 1 rồi 2 giây, rồi mới báo lỗi
const RETRIES_MS = 4000;
const getConversations = () => [
  toConversation('c1', TITLE, { question: 'Hỏi một', answer: 'Đáp một' }),
  toConversation('c2', 'Hội thoại hai', { question: 'Hỏi hai', answer: 'Đáp hai' }),
];
const panel = (page) => page.getByRole('region', { name: 'Khung chat' });
const questions = (page) => page.locator('[data-role="user"]');
const answers = (page) => page.locator('[data-role="assistant"]');
const composer = (page) => page.getByRole('textbox', { name: 'Câu hỏi cho trợ lý' });
const openConversation = (page, title) => page.getByRole('button', { name: title, exact: false }).first().click();
const holdFirst = (gate) => (id, index) => (id === 'c1' && index === 0 ? gate : null);
const DONE = (messageId) => ['done', { conversationId: 'c1', intent: 'rag', messageId }];

async function openChat(page, path, options) {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.clock.setFixedTime(new Date(NOW));
  await installMockApi(page, { authenticated: true });
  const api = await installStreamChatApi(page, options);
  await page.goto(path);
  return { ...api, pageErrors };
}

// Ghi lại mỗi lần khung chat không có đúng một bản của chữ `text` (mất hoặc trùng), dù chỉ một lần vẽ:
// MutationObserver chạy sau mỗi lần React đổi DOM
async function watchText(page, text) {
  await page.evaluate((watched) => {
    const frame = document.querySelector('section[aria-label="Khung chat"]');
    window.unsteady ??= [];
    new MutationObserver(() => {
      const copies = frame.textContent.split(watched).length - 1;
      const seen = `${copies} bản "${watched}"`;
      if (copies !== 1 && !window.unsteady.includes(seen)) window.unsteady.push(seen);
    }).observe(frame, { childList: true, subtree: true, characterData: true });
  }, text);
}

// Hỏi và nhận hết chữ của câu trả lời, luồng còn mở. Câu trả lời được theo dõi từ đây: từ giờ nó không được rời màn hình
async function streamAnswer(page, index, question, answer) {
  await ask(page, question, index);
  await sendEvents(page, index, [['mode', 'ai'], ['token', answer]]);
  await expect(panel(page).getByText(answer)).toBeVisible();
  await watchText(page, answer);
}

// Server thật lưu câu hỏi (kèm client_message_id) ngay khi nhận lượt
async function saveQuestion(page, conversation, index, question) {
  const clientMessageId = await page.evaluate((at) => window.chatTurns[at].body.clientMessageId, index);
  conversation.messages.push(toMessage(`q-${index}`, 'user', question, { client_message_id: clientMessageId }));
}

// Server phát các sự kiện cuối rồi đóng luồng; trang ghi lượt vào cache và mở lại ô nhập
async function endTurn(page, index, events) {
  await sendEvents(page, index, events, 'close');
  await expect(composer(page)).toBeEnabled();
}

// Một lượt trọn vẹn ở hội thoại c1. Có `savedTo` thì server giả lưu lượt này vào hội thoại đó trước khi phát done, như server thật
async function completeTurn(page, { index = 0, question = QUESTION, answer = ANSWER, messageId = 'm-new', savedTo } = {}) {
  await streamAnswer(page, index, question, answer);
  if (savedTo) {
    await saveQuestion(page, savedTo, index, question);
    savedTo.messages.push(toMessage(messageId, 'assistant', answer));
  }
  await endTurn(page, index, [DONE(messageId)]);
}

// React Query báo cho React ở nhịp timer kế tiếp: chờ qua nhịp đó rồi mới kiểm "không có gì đổi"
const settle = (page) => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 150)));

async function release(page, gate) {
  gate.open();
  await gate.sent;
  await settle(page);
}

async function expectWholeConversation(page, turns = [[QUESTION, ANSWER]]) {
  await expect(questions(page)).toHaveText([/Hỏi một/, ...turns.map(([question]) => new RegExp(question))]);
  await expect(answers(page)).toHaveText([/Đáp một/, ...turns.map(([, answer]) => new RegExp(answer))]);
  await expect(panel(page).getByRole('heading', { name: TITLE })).toBeVisible();
}

// Từ lúc còn đang stream tới giờ, câu trả lời nào cũng luôn có đúng một bản trên màn hình, và trang không ném lỗi
async function expectSteady(page, api) {
  expect(await page.evaluate(() => window.unsteady)).toEqual([]);
  expect(api.pageErrors).toEqual([]);
}

test('lịch sử về sau khi lượt đã xong, mang bản đọc trước lượt đó → lượt vừa hỏi vẫn còn, tin cũ nằm trên, không trùng', async ({ page }) => {
  const gate = createGate();
  // Server giả không lưu lượt mới: mọi lần GET, kể cả lần tải lại, đều trả bản đọc trước lượt đó
  const api = await openChat(page, '/chat?c=c1', { conversations: getConversations(), replyTo: holdFirst(gate) });
  await completeTurn(page);

  await release(page, gate);

  await expectWholeConversation(page);
  await expectSteady(page, api);
});

test('lần tải lại đã có lượt vừa hỏi (server đã lưu) → mỗi tin đúng một bản, response cũ về sau cùng cũng không đè', async ({ page }) => {
  const gate = createGate();
  const conversations = getConversations();
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo: holdFirst(gate) });
  await completeTurn(page, { savedTo: conversations[0] });

  await release(page, gate);

  await expectWholeConversation(page);
  await expectSteady(page, api);
  // Một lần lúc mở trang (bị bỏ), một lần tải lại sau khi lượt xong
  expect(api.conversationGets).toEqual(['c1', 'c1']);
});

test('lịch sử dài về sau → tin cũ chen lên trên, lượt vừa hỏi vẫn nằm trong khung nhìn', async ({ page }) => {
  const gate = createGate();
  const conversation = toConversation('c1', TITLE, { question: 'Hỏi một', answer: 'Đáp một' });
  for (let i = 0; i < 12; i += 1) {
    conversation.messages.push(toMessage(`old-q-${i}`, 'user', `Câu cũ ${i}`), toMessage(`old-a-${i}`, 'assistant', 'Đáp cũ dài. '.repeat(40)));
  }
  const api = await openChat(page, '/chat?c=c1', { conversations: [conversation], replyTo: holdFirst(gate) });
  await completeTurn(page, { savedTo: conversation });

  await release(page, gate);

  await expect(questions(page)).toHaveCount(14);
  await expect(questions(page).last()).toHaveText(new RegExp(QUESTION));
  await expect(questions(page).last()).toBeInViewport();
  await expect(panel(page).getByText(ANSWER)).toBeInViewport();
  await expectSteady(page, api);
});

test('tải lịch sử hỏng (500) sau khi lượt đã xong → lượt vừa hỏi vẫn còn, không hiện màn lỗi; lượt sau tải lại đủ hội thoại', async ({ page }) => {
  const gate = createGate();
  const conversations = getConversations();
  let isDown = true;
  const replyTo = (id, index) => (index === 0 ? { ...gate, status: 500 } : isDown ? { status: 500 } : null);
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo });
  await completeTurn(page, { savedTo: conversations[0] });

  await release(page, gate);
  await page.waitForTimeout(RETRIES_MS);

  await expect(questions(page)).toHaveText([new RegExp(QUESTION)]);
  await expect(answers(page)).toHaveText([new RegExp(ANSWER)]);
  await expect(panel(page).getByText('Không tải được hội thoại.')).toHaveCount(0);
  // Chưa có lịch sử thì tên hội thoại lấy từ danh sách bên trái, không phải câu vừa hỏi
  await expect(panel(page).getByRole('heading', { name: TITLE })).toBeVisible();
  await expectSteady(page, api);
  // Có tải lại sau khi lượt xong, và lần tải lại đó cũng hỏng
  expect(api.conversationGets.length).toBeGreaterThan(1);

  isDown = false;
  await completeTurn(page, { index: 1, question: 'Câu thứ hai', answer: 'Trả lời thứ hai', messageId: 'm-2', savedTo: conversations[0] });

  await expectWholeConversation(page, [[QUESTION, ANSWER], ['Câu thứ hai', 'Trả lời thứ hai']]);
  await expectSteady(page, api);
});

test('hỏi tiếp khi lần tải lại của lượt trước chưa về → đủ cả hai lượt, các response cũ về sau không đè', async ({ page }) => {
  const gates = [createGate(), createGate()];
  const conversations = getConversations();
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo: (id, index) => gates[index] ?? null });
  const turns = [[QUESTION, ANSWER], ['Câu thứ hai', 'Trả lời thứ hai']];
  await completeTurn(page, { savedTo: conversations[0] });
  await completeTurn(page, { index: 1, question: turns[1][0], answer: turns[1][1], messageId: 'm-2', savedTo: conversations[0] });

  // Lần đầu đọc trước cả hai lượt, lần tải lại của lượt một đọc trước lượt hai
  await release(page, gates[0]);
  await expectWholeConversation(page, turns);
  await release(page, gates[1]);

  await expectWholeConversation(page, turns);
  await expectSteady(page, api);
  expect(api.conversationGets).toEqual(['c1', 'c1', 'c1']);
});

test('server không lưu được câu trả lời (done không có messageId) → phần đã viết và nút Thử lại vẫn còn sau khi lịch sử về', async ({ page }) => {
  const gate = createGate();
  const conversations = getConversations();
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo: holdFirst(gate) });
  await streamAnswer(page, 0, QUESTION, 'Dở dang');
  await saveQuestion(page, conversations[0], 0, QUESTION);
  const failed = ['error', { code: 'CHAT_STREAM_FAILED', message: 'Lỗi khi lưu hoặc gửi câu trả lời.' }];
  await endTurn(page, 0, [failed, ['done', { conversationId: 'c1', intent: null, messageId: null }]]);

  await release(page, gate);

  await expect(questions(page)).toHaveText([/Hỏi một/, new RegExp(QUESTION)]);
  await expect(answers(page)).toHaveText([/Đáp một/, /Dở dang/]);
  await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  await expectSteady(page, api);
});

test('đang tải lại ở nền (dữ liệu quá 5 phút) mà lượt xong trước → response cũ không đè mất lượt vừa hỏi', async ({ page }) => {
  const gate = createGate();
  const conversations = getConversations();
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo: (id, index) => (id === 'c1' && index === 1 ? gate : null) });
  await expect(panel(page).getByText('Đáp một')).toBeVisible();
  await openConversation(page, 'Hội thoại hai');
  await expect(panel(page).getByText('Đáp hai')).toBeVisible();
  // Quay lại sau hơn 5 phút: tin cũ vẫn hiện, React Query tải lại ở nền và lần tải đó bị giữ
  await page.clock.setFixedTime(new Date(Date.parse(NOW) + 6 * 60 * 1000));
  await openConversation(page, TITLE);
  await expect(panel(page).getByText('Đáp một')).toBeVisible();
  await expect.poll(() => api.conversationGets.filter((id) => id === 'c1').length).toBe(2);
  await completeTurn(page, { savedTo: conversations[0] });

  await release(page, gate);

  await expectWholeConversation(page);
  await expectSteady(page, api);
});

test('hội thoại đã tải xong: lượt bình thường không gọi lại GET hội thoại', async ({ page }) => {
  const api = await openChat(page, '/chat?c=c1', { conversations: getConversations() });
  await expect(panel(page).getByText('Đáp một')).toBeVisible();

  await completeTurn(page);
  await settle(page);

  await expectWholeConversation(page);
  await expectSteady(page, api);
  expect(api.conversationGets).toEqual(['c1']);
});

test('hội thoại mới tạo: không gọi GET hội thoại nào, tên tạm là câu hỏi', async ({ page }) => {
  const conversations = [];
  const api = await openChat(page, '/chat', { conversations });
  await ask(page, QUESTION, 0);
  conversations.unshift(toConversation('n1', QUESTION, { question: QUESTION, answer: ANSWER }));
  await sendEvents(page, 0, [['mode', 'ai'], ['token', ANSWER], ['done', { conversationId: 'n1', intent: 'rag', messageId: 'n1-a' }]], 'close');

  await expect(page).toHaveURL(/c=n1/);
  await expect(panel(page).getByText(ANSWER)).toBeVisible();
  await expect(panel(page).getByRole('heading', { name: QUESTION })).toBeVisible();
  await settle(page);
  expect(api.conversationGets).toEqual([]);
  expect(api.pageErrors).toEqual([]);
});
