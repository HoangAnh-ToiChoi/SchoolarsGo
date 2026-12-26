import { expect, test } from '@playwright/test';

import { installMockApi } from './fixtures/mockApi.js';
import { ask, installStreamChatApi, sendEvents, toConversation, waitForTurn } from './fixtures/streamChatApi.js';

const NOW = '2026-12-23T03:00:00Z';
const DONE = (conversationId, messageId) => ['done', { conversationId, intent: 'rag', messageId }];
const getConversations = () => [
  toConversation('c1', 'Hội thoại một', { question: 'Hỏi một', answer: 'Đáp một' }),
  toConversation('c2', 'Hội thoại hai', { question: 'Hỏi hai', answer: 'Đáp hai' }),
];
const questions = (page) => page.locator('[data-role="user"]');
const panel = (page) => page.getByRole('region', { name: 'Khung chat' });
const openConversation = (page, title) => page.getByRole('button', { name: title, exact: false }).first().click();

function toSource(n, extra) {
  return { n, title: `Nguồn ${n}`, url: `https://uni${n}.example/a`, updatedAt: null, kind: 'scholarship', scholarshipId: `s${n}`, ...extra };
}

async function openChat(page, path, { now = NOW, width = 1280, ...options } = {}) {
  await page.setViewportSize({ width, height: 800 });
  if (now) await page.clock.setFixedTime(new Date(now));
  await installMockApi(page, { authenticated: true });
  await installStreamChatApi(page, options);
  await page.goto(path);
}

// Tạo hội thoại mới ở /chat rồi mở hội thoại hai: tình huống từng làm lượt của hội thoại hai lẫn sang hội thoại mới
async function createThenOpenSecond(page) {
  const conversations = getConversations();
  await openChat(page, '/chat', { conversations });
  await ask(page, 'Câu hỏi mới', 0);
  conversations.unshift(toConversation('n1', 'Hội thoại mới tạo', { question: 'Câu hỏi mới', answer: 'Trả lời mới' }));
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Trả lời mới'], DONE('n1', 'n1-a')], 'close');
  await expect(page).toHaveURL(/c=n1/);
  await expect(panel(page).getByText('Trả lời mới')).toBeVisible();

  await openConversation(page, 'Hội thoại hai');
  await expect(panel(page).getByText('Đáp hai')).toBeVisible();
}

test('lượt hỏng ở hội thoại khác không hiện khi quay lại hội thoại vừa tạo', async ({ page }) => {
  await createThenOpenSecond(page);
  await ask(page, 'Riêng của hội thoại hai', 1);
  await sendEvents(page, 1, [['mode', 'ai'], ['token', 'Dở dang']], 'drop');
  await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();

  await openConversation(page, 'Hội thoại mới tạo');

  await expect(panel(page).getByText('Trả lời mới')).toBeVisible();
  await expect(questions(page)).toHaveText([/Câu hỏi mới/]);
  await expect(panel(page).getByText('Dở dang')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);
});

test('bấm Back khi hội thoại khác đang trả lời → lượt đó dừng, không lẫn sang', async ({ page }) => {
  await createThenOpenSecond(page);
  await ask(page, 'Riêng của hội thoại hai', 1);
  await sendEvents(page, 1, [['mode', 'ai'], ['token', 'Đang viết']]);
  await expect(panel(page).getByText('Đang viết')).toBeVisible();

  await page.goBack();

  await expect(panel(page).getByText('Trả lời mới')).toBeVisible();
  await expect(questions(page)).toHaveText([/Câu hỏi mới/]);
  await expect(panel(page).getByText('Đang viết')).toHaveCount(0);
  expect(await page.evaluate(() => window.chatTurns[1].aborted)).toBe(true);
});

test('câu trả lời của hội thoại vừa tạo có lỗi vẫn giữ nút Thử lại sau khi đổi URL', async ({ page }) => {
  await openChat(page, '/chat');
  await ask(page, 'Câu hỏi mới', 0);
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Nửa câu'], ['error', { code: 'CHATBOT_OFFLINE', message: 'Mất trợ lý' }], DONE('n1', 'm1')], 'close');

  await expect(page).toHaveURL(/c=n1/);
  await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  await expect(panel(page).getByText('Nửa câu')).toBeVisible();
});

test('Thử lại sau lỗi → câu hỏi chỉ hiện một lần, lúc đang trả lời lẫn khi xong', async ({ page }) => {
  await openChat(page, '/chat?c=c1', { conversations: getConversations() });
  await expect(panel(page).getByText('Đáp một')).toBeVisible();
  await ask(page, 'Câu bị lỗi', 0);
  await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Nửa câu'], ['error', { code: 'CHATBOT_OFFLINE', message: 'Mất trợ lý' }], DONE('c1', 'm1')], 'close');

  await page.getByRole('button', { name: 'Thử lại' }).click();
  await waitForTurn(page, 1);
  await sendEvents(page, 1, [['mode', 'ai'], ['token', 'Đủ câu']]);
  await expect(panel(page).getByText('Đủ câu')).toBeVisible();
  await expect(questions(page)).toHaveText([/Hỏi một/, /Câu bị lỗi/]);

  await sendEvents(page, 1, [DONE('c1', 'm2')], 'close');
  await expect(page.getByRole('textbox', { name: 'Câu hỏi cho trợ lý' })).toBeEnabled();
  await expect(questions(page)).toHaveText([/Hỏi một/, /Câu bị lỗi/]);
  const ids = await page.evaluate(() => window.chatTurns.map((turn) => turn.body.clientMessageId));
  expect(ids[0]).toBe(ids[1]);
});

const LONG_TITLES = ['Học bổng thạc sĩ toàn phần dành cho sinh viên quốc tế', 'Studienstipendium'.repeat(12)];

for (const width of [360, 768, 1024, 1280]) {
  test(`${width}px: tiêu đề nguồn dài không làm khung tin nhắn cuộn ngang; nút trong chat cao từ 40px`, async ({ page }) => {
    const sources = [
      toSource(1, { title: LONG_TITLES[0] }),
      toSource(2, { title: LONG_TITLES[1], url: '/scholarships/mext-research-student' }),
      toSource(3, { title: LONG_TITLES[1], url: 'khong-mo-duoc', scholarshipId: null }),
    ];
    const conversations = [toConversation('c1', 'Hội thoại một', { question: 'Hỏi', answer: 'Đáp [1] [2] [3]', sources })];
    await openChat(page, '/chat?c=c1', { width, conversations });
    await expect(panel(page).getByText('Nguồn', { exact: true })).toBeVisible();

    const overflow = await page.getByRole('list', { name: 'Tin nhắn', exact: true }).evaluate((list) => list.parentElement.scrollWidth - list.parentElement.clientWidth);
    expect(overflow).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    await ask(page, 'Câu bị lỗi', 0);
    await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Nửa câu']], 'drop');
    const retry = page.getByRole('button', { name: 'Thử lại' });
    await expect(retry).toBeVisible();
    expect((await retry.boundingBox()).height).toBeGreaterThanOrEqual(40);
    if (width < 1024) await page.getByRole('button', { name: 'Mở danh sách hội thoại' }).click();
    const withdraw = page.getByRole('button', { name: 'Rút lại đồng ý' });
    expect((await withdraw.boundingBox()).height).toBeGreaterThanOrEqual(40);
  });

  test(`${width}px chưa đồng ý: nút Bật trợ lý AI cao từ 40px, không trôi ngang; thanh mời bật gọn mà vẫn báo hội thoại được lưu`, async ({ page }) => {
    await openChat(page, '/chat', { width, consent: { chat: false, shareQuestions: false, version: null, consentedAt: null } });

    const enable = page.getByRole('button', { name: 'Bật trợ lý AI' });
    await expect(enable).toBeVisible();
    const { height } = await enable.boundingBox();
    expect(height).toBeGreaterThanOrEqual(40);
    // Ở 360px chữ từng bị ép cạnh nút thành 7 dòng: thanh cao gấp ba lần nút, lấn vùng tin nhắn
    const bar = enable.locator('..');
    expect((await bar.boundingBox()).height).toBeLessThanOrEqual(2 * height);
    await expect(bar.getByText(/Câu hỏi không gửi cho AI\. Hội thoại vẫn được lưu, bạn xóa được/)).toBeVisible();
    // Nút đỏ duy nhất của khung chat là nút gửi câu hỏi
    const buttons = await panel(page).getByRole('button').evaluateAll((items) => items.map((item) => [item.ariaLabel ?? item.textContent, getComputedStyle(item).backgroundColor]));
    const [, red] = buttons.find(([label]) => label === 'Gửi câu hỏi');
    expect(buttons.filter(([, color]) => color === red)).toEqual([['Gửi câu hỏi', red]]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

const DEADLINE_SOURCE = toSource(1, {
  deadlineState: 'open',
  checkedAt: '2026-12-20',
  deadlines: [{ date: '2027-01-15', kind: 'scholarship', appliesTo: '', note: '' }],
});
const withDeadline = () => [toConversation('c1', 'Hội thoại một', { question: 'Hỏi', answer: 'Đáp [1]', sources: [DEADLINE_SOURCE] })];

for (const timezoneId of ['America/Los_Angeles', 'Europe/London', 'Asia/Ho_Chi_Minh']) {
  test.describe(`trình duyệt ở ${timezoneId}`, () => {
    test.use({ timezoneId });

    test('hạn nộp hiện đúng ngày và hết hạn đúng nửa đêm giờ Việt Nam', async ({ page }) => {
      await openChat(page, '/chat?c=c1', { now: '2027-01-15T16:59:00Z', conversations: withDeadline() });
      await expect(page.getByText('15/01/2027 (hạn học bổng)')).toBeVisible();
      await expect(page.getByText('Còn nhận hồ sơ')).toBeVisible();
      await expect(page.getByText('Đã kiểm tra hạn ngày 20/12/2026')).toBeVisible();

      await page.clock.setFixedTime(new Date('2027-01-15T17:01:00Z'));
      await page.reload();
      await expect(page.getByText('Đã hết hạn nộp')).toBeVisible();
      await expect(page.getByText('15/01/2027 (hạn học bổng), đã qua')).toBeVisible();
    });
  });
}

test('tab mở qua đêm tự đổi sang hết hạn, không cần tải lại', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-15T10:00:00Z') });
  await openChat(page, '/chat?c=c1', { now: null, conversations: withDeadline() });
  await expect(page.getByText('Còn nhận hồ sơ')).toBeVisible();

  await page.clock.fastForward('48:00:00');

  await expect(page.getByText('Đã hết hạn nộp')).toBeVisible();
});
