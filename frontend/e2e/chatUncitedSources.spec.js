import { expect, test } from '@playwright/test';

import { E2E_SCHOLARSHIPS, installMockApi } from './fixtures/mockApi.js';
import { ask, installStreamChatApi, sendEvents, toConversation } from './fixtures/streamChatApi.js';

// Lỗi B2 (phần giao diện): câu trả lời không trích thẻ nào mà mọi thẻ vẫn hiện dưới tiêu đề "Nguồn"
const NOW = '2026-12-23T03:00:00Z';
const [, inApp] = E2E_SCHOLARSHIPS;
const OFFICIAL_URL = 'https://official.example/apply';
const LONG_TITLE = 'Học bổng toàn phần dành cho nghiên cứu sinh quốc tế tại Đại học Công nghệ và Khoa học Ứng dụng '.repeat(2).trim();
const HANDBOOK_TITLE = 'Cẩm nang › Bài luận';
const SOURCES = [
  { n: 1, title: inApp.title, url: `/scholarships/${inApp.slug}`, updatedAt: '2026-12-20', kind: 'scholarship', scholarshipId: inApp.id, officialUrl: OFFICIAL_URL },
  { n: 2, title: LONG_TITLE, url: 'https://uni.example/award', updatedAt: null, kind: 'scholarship', scholarshipId: 'outside-1' },
  { n: 3, title: HANDBOOK_TITLE, url: 'https://example.org/handbook', updatedAt: null, kind: 'handbook', scholarshipId: null },
];
const QUESTION = 'Chevening có cần điểm GMAT không?';
const UNCITED_ANSWER = 'Mình chưa có thông tin về điểm GMAT của học bổng này.';
const UNCITED_HEADING = 'Tài liệu liên quan';
const UNCITED_NOTE = 'Câu trả lời không ghi rõ lấy từ tài liệu nào. Bạn nên kiểm tra lại ở trang chính thức.';

const panel = (page) => page.getByRole('region', { name: 'Khung chat' });
// Đúng dòng tiêu đề "Nguồn", không tính "Nguồn khác đã đọc" hay tên thẻ
const sourceHeading = (page) => panel(page).getByText('Nguồn', { exact: true });
const savedTurn = (answer, sources) => [toConversation('c1', 'Hội thoại một', { question: QUESTION, answer, sources })];

async function openChat(page, path, { width = 1280, ...options } = {}) {
  await page.setViewportSize({ width, height: 800 });
  await page.clock.setFixedTime(new Date(NOW));
  await installMockApi(page, { authenticated: true });
  await installStreamChatApi(page, options);
  await page.goto(path);
}

async function expectUncited(page) {
  await expect(panel(page).getByText(UNCITED_HEADING, { exact: true })).toBeVisible();
  await expect(panel(page).getByText(UNCITED_NOTE, { exact: true })).toBeVisible();
  await expect(sourceHeading(page)).toHaveCount(0);
  await expect(panel(page).getByText(/Nguồn khác đã đọc/)).toHaveCount(0);
}

for (const width of [360, 1280]) {
  test(`${width}px: câu trả lời không trích số nào → "Tài liệu liên quan" kèm lời nhắc, thẻ và nút vẫn đủ, không trôi ngang`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await openChat(page, '/chat?c=c1', { width, conversations: savedTurn(UNCITED_ANSWER, SOURCES) });

    await expectUncited(page);

    // Không giấu thẻ nào: cả ba thẻ hiện sẵn, không phải bấm mở
    await expect(panel(page).getByRole('link', { name: inApp.title })).toBeVisible();
    await expect(panel(page).getByText(LONG_TITLE)).toBeVisible();
    await expect(panel(page).getByText(HANDBOOK_TITLE)).toBeVisible();
    // Lời nhắc bảo kiểm tra ở trang chính thức nên nút tới trang đó (và nút Lưu) phải còn
    const actions = page.getByRole('group', { name: `Việc tiếp theo với ${inApp.title}` });
    await expect(actions.getByRole('button', { name: 'Lưu học bổng' })).toBeVisible();
    await expect(actions.getByRole('link', { name: /Trang chính thức/ })).toHaveAttribute('href', OFFICIAL_URL);

    const listOverflow = await page.getByRole('list', { name: 'Tin nhắn', exact: true }).evaluate((list) => list.parentElement.scrollWidth - list.parentElement.clientWidth);
    expect(listOverflow).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('câu trả lời chỉ ghi số không có thẻ ([7] khi có một nguồn) → cũng là "Tài liệu liên quan", [7] không bấm được', async ({ page }) => {
  await openChat(page, '/chat?c=c1', { conversations: savedTurn('Hạn nộp là 05/11/2027 [7].', [SOURCES[0]]) });

  await expectUncited(page);
  await expect(panel(page).getByText('Hạn nộp là 05/11/2027 [7].')).toBeVisible();
  await expect(page.getByRole('button', { name: /Xem nguồn/ })).toHaveCount(0);
});

test('câu trả lời ghi "[01]" → số đó bấm được tới thẻ 1 thì thẻ 1 cũng nằm dưới "Nguồn", không thành "Tài liệu liên quan"', async ({ page }) => {
  await openChat(page, '/chat?c=c1', { conversations: savedTurn('Hạn nộp là 31/01/2027 [01].', [SOURCES[0]]) });

  await expect(page.getByRole('button', { name: 'Xem nguồn 1' })).toBeVisible();
  await expect(sourceHeading(page)).toBeVisible();
  await expect(panel(page).getByText(UNCITED_HEADING, { exact: true })).toHaveCount(0);
  await expect(panel(page).getByText(UNCITED_NOTE, { exact: true })).toHaveCount(0);
});

test('câu trả lời có trích [n] → vẫn là "Nguồn", thẻ không được trích gập trong "Nguồn khác đã đọc"', async ({ page }) => {
  await openChat(page, '/chat?c=c1', { conversations: savedTurn('Chevening cần 2 năm kinh nghiệm làm việc [1].', SOURCES) });

  await expect(sourceHeading(page)).toBeVisible();
  await expect(panel(page).getByText(UNCITED_HEADING, { exact: true })).toHaveCount(0);
  await expect(panel(page).getByText(UNCITED_NOTE, { exact: true })).toHaveCount(0);
  await expect(panel(page).getByRole('link', { name: inApp.title })).toBeVisible();
  await expect(panel(page).getByText(HANDBOOK_TITLE)).toBeHidden();

  await panel(page).getByText('Nguồn khác đã đọc (2)').click();
  await expect(panel(page).getByText(HANDBOOK_TITLE)).toBeVisible();
  await expect(panel(page).getByText(LONG_TITLE)).toBeVisible();
});

test('lượt đang trả lời: thẻ tới sau chữ mà câu không trích số nào → tiêu đề đúng ngay lúc thẻ hiện và sau khi xong', async ({ page }) => {
  const conversations = [];
  await openChat(page, '/chat', { conversations });
  await ask(page, QUESTION, 0);
  await sendEvents(page, 0, [['mode', 'ai'], ['step', 'generate'], ['token', UNCITED_ANSWER], ['sources', SOURCES]]);

  await expectUncited(page);

  conversations.unshift(toConversation('n1', 'Hội thoại mới tạo', { question: QUESTION, answer: UNCITED_ANSWER, sources: SOURCES }));
  await sendEvents(page, 0, [['done', { conversationId: 'n1', intent: 'rag', messageId: 'n1-a' }]], 'close');
  await expect(page).toHaveURL(/c=n1/);
  await expect(page.getByRole('textbox', { name: 'Câu hỏi cho trợ lý' })).toBeEnabled();
  await expectUncited(page);
});
