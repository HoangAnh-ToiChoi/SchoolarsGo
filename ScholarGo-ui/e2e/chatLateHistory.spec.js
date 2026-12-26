import { expect, test } from '@playwright/test';

import { installMockApi } from './fixtures/mockApi.js';
import { ask, createGate, installStreamChatApi, sendEvents, toConversation, toMessage } from './fixtures/streamChatApi.js';

// Mở một hội thoại cũ rồi hỏi ngay, trả lời xong trước khi lịch sử về: thứ người dùng vừa thấy không được biến mất
const NOW = '2026-12-23T03:00:00Z';
const TITLE = 'Hội thoại một';
const QUESTION = 'Câu vừa hỏi';
const ANSWER = 'Trả lời vừa xong';
const HISTORY_FAILED = 'Chưa tải được đủ hội thoại này, có thể còn thiếu tin.';
// React Query thử lại lần tải hỏng hai lần, sau 1 rồi 2 giây, rồi mới báo lỗi: một lần tải hỏng hẳn là 3 lần GET, mất hơn 3 giây
const FAILED_LOAD_GETS = 3;
const RETRIES_TIMEOUT = 15_000;
const getConversations = () => [
  toConversation('c1', TITLE, { question: 'Hỏi một', answer: 'Đáp một' }),
  toConversation('c2', 'Hội thoại hai', { question: 'Hỏi hai', answer: 'Đáp hai' }),
];
const panel = (page) => page.getByRole('region', { name: 'Khung chat' });
const questions = (page) => page.locator('[data-role="user"]');
const answers = (page) => page.locator('[data-role="assistant"]');
const composer = (page) => page.getByRole('textbox', { name: 'Câu hỏi cho trợ lý' });
const chatTitle = (page) => panel(page).getByRole('heading');
// Dòng báo lịch sử tải hỏng nằm cuối khung tin nhắn, kèm nút "Thử lại" của riêng nó
const historyNotice = (page) => panel(page).getByRole('alert').filter({ hasText: HISTORY_FAILED });
const reloadHistory = (page) => historyNotice(page).getByRole('button', { name: 'Thử lại' }).click();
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

// Mở c1 rồi hỏi ngay; lịch sử hỏng (500) cả ở lần tải lúc mở trang lẫn lần tải lại sau lượt, cho tới khi `server.isDown` thành false.
// Trả về khi lần tải lại đã thử đủ số lần
async function failReload(page) {
  const gate = createGate();
  const conversations = getConversations();
  const server = { isDown: true };
  const replyTo = (id, index) => (index === 0 ? { ...gate, status: 500 } : server.isDown ? { status: 500 } : null);
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo });
  await completeTurn(page, { savedTo: conversations[0] });

  await release(page, gate);
  // Một lần lúc mở trang (bị bỏ) + lần tải lại sau lượt với đủ các lần thử lại của nó
  await expect.poll(() => api.conversationGets.length, { timeout: RETRIES_TIMEOUT }).toBe(1 + FAILED_LOAD_GETS);
  return { api, conversations, server };
}

test('tải lịch sử hỏng (500) sau khi lượt đã xong → lượt vừa hỏi vẫn còn, báo thiếu tin cũ chứ không hiện màn lỗi; lượt sau tải lại đủ hội thoại', async ({ page }) => {
  const { api, conversations, server } = await failReload(page);

  await expect(historyNotice(page)).toBeVisible();
  await expect(questions(page)).toHaveText([new RegExp(QUESTION)]);
  await expect(answers(page)).toHaveText([new RegExp(ANSWER)]);
  await expect(panel(page).getByText('Không tải được hội thoại.')).toHaveCount(0);
  // Chưa có lịch sử thì tên hội thoại lấy từ danh sách bên trái, không phải câu vừa hỏi
  await expect(chatTitle(page)).toHaveText(TITLE);
  await expectSteady(page, api);
  // Báo lỗi xong thì thôi, không tự gọi thêm
  expect(api.conversationGets).toHaveLength(1 + FAILED_LOAD_GETS);

  server.isDown = false;
  await completeTurn(page, { index: 1, question: 'Câu thứ hai', answer: 'Trả lời thứ hai', messageId: 'm-2', savedTo: conversations[0] });

  await expectWholeConversation(page, [[QUESTION, ANSWER], ['Câu thứ hai', 'Trả lời thứ hai']]);
  await expect(historyNotice(page)).toHaveCount(0);
  await expectSteady(page, api);
});

test('tải lịch sử hỏng (500) sau khi lượt đã xong, server chạy lại → bấm "Thử lại" ở dòng báo thiếu tin cũ: tin cũ về, lượt vừa hỏi vẫn đúng một bản', async ({ page }) => {
  const { api, server } = await failReload(page);
  await expect(historyNotice(page)).toBeVisible();

  server.isDown = false;
  await reloadHistory(page);

  await expectWholeConversation(page);
  await expect(historyNotice(page)).toHaveCount(0);
  await expectSteady(page, api);
  expect(api.conversationGets).toHaveLength(1 + FAILED_LOAD_GETS + 1);
});

test('lịch sử tải hỏng từ lúc mở mà vẫn hỏi → đang trả lời đã báo thiếu tin cũ; bấm "Thử lại" thì tin cũ về, lượt đang chạy không trùng không mất', async ({ page }) => {
  const conversations = getConversations();
  const server = { isDown: true };
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo: () => (server.isDown ? { status: 500 } : null) });
  await expect(panel(page).getByText('Không tải được hội thoại.')).toBeVisible({ timeout: RETRIES_TIMEOUT });

  await streamAnswer(page, 0, QUESTION, ANSWER);
  await saveQuestion(page, conversations[0], 0, QUESTION);
  // Khung chuyển sang hiện lượt đang chạy: màn lỗi nhường chỗ, lỗi tải lịch sử vẫn phải còn được báo
  await expect(historyNotice(page)).toBeVisible();
  await expect(panel(page).getByText('Không tải được hội thoại.')).toHaveCount(0);

  server.isDown = false;
  await reloadHistory(page);
  await expect(questions(page)).toHaveText([/Hỏi một/, new RegExp(QUESTION)]);
  await expect(historyNotice(page)).toHaveCount(0);
  conversations[0].messages.push(toMessage('m-new', 'assistant', ANSWER));
  await endTurn(page, 0, [DONE('m-new')]);

  await expectWholeConversation(page);
  await expectSteady(page, api);
  expect(api.conversationGets).toHaveLength(FAILED_LOAD_GETS + 1);
});

test('hội thoại không còn (404) mà vẫn hỏi → không báo thiếu tin cũ: không có gì để tải lại', async ({ page }) => {
  const api = await openChat(page, '/chat?c=gone', { conversations: getConversations() });
  await expect(panel(page).getByText('Không tìm thấy hội thoại này, có thể đã bị xóa.')).toBeVisible();

  await streamAnswer(page, 0, QUESTION, ANSWER);

  await expect(historyNotice(page)).toHaveCount(0);
  expect(api.pageErrors).toEqual([]);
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

test('danh sách hội thoại và lịch sử đều chưa về khi lượt xong → không lấy câu vừa hỏi làm tên hội thoại, danh sách về là hiện tên thật', async ({ page }) => {
  const [history, reload, list] = [createGate(), createGate(), createGate()];
  const conversations = getConversations();
  const replyTo = (id, index) => (id === 'c1' ? [history, reload][index] ?? null : null);
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo, listGate: list });
  await completeTurn(page, { savedTo: conversations[0] });

  // Hội thoại có sẵn mà chưa biết tên: giữ tên mặc định
  await expect(chatTitle(page)).toHaveText('Hội thoại mới');
  list.open();
  await expect(chatTitle(page)).toHaveText(TITLE);

  await release(page, reload);
  await release(page, history);

  await expectWholeConversation(page);
  await expectSteady(page, api);
});

test('xóa hội thoại đang mở khi lần tải lại sau lượt chưa về → bấm Back không hiện lại hội thoại đã xóa', async ({ page }) => {
  const [history, reload] = [createGate(), createGate()];
  const conversations = getConversations();
  const api = await openChat(page, '/chat?c=c1', { conversations, replyTo: (id, index) => (id === 'c1' ? [history, reload][index] ?? null : null) });
  await completeTurn(page, { savedTo: conversations[0] });

  await page.getByRole('button', { name: `Xóa hội thoại ${TITLE}` }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa hội thoại', exact: true }).click();
  await expect(page).not.toHaveURL(/c=c1/);
  conversations.shift();
  // Hai response của hội thoại đã xóa về sau cùng: không được dựng lại cache cho nó
  await release(page, reload);
  await release(page, history);
  await page.goBack();

  await expect(page).toHaveURL(/c=c1/);
  await settle(page);
  await expect(panel(page).getByText(ANSWER)).toHaveCount(0);
  await expect(questions(page)).toHaveCount(0);
  expect(api.pageErrors).toEqual([]);
});
