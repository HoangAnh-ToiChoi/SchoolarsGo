import { expect, test } from '@playwright/test';

import { E2E_SCHOLARSHIPS, installMockApi } from './fixtures/mockApi.js';
import { ask, installStreamChatApi, sendEvents, toConversation, waitForTurn } from './fixtures/streamChatApi.js';

// Production chưa có dịch vụ chatbot: /chatAi/status luôn trả online=false, và phần lớn người dùng chưa từng đồng ý dùng AI
const OFFLINE = () => ({ online: false });
const NO_CONSENT = { chat: false, shareQuestions: false, version: null, consentedAt: null };
const KEYS_HINT = 'Nhấn Enter để gửi, Shift+Enter để xuống dòng';
const BASIC_HINT = 'Trả lời chỉ dựa trên dữ liệu học bổng có trên ScholarsGo';
const AI_HINT = 'Trợ lý AI trả lời kèm nguồn, bạn nên kiểm lại ở trang chính thức';

const panel = (page) => page.getByRole('region', { name: 'Khung chat' });
const textbox = (page) => page.getByRole('textbox', { name: 'Câu hỏi cho trợ lý' });
const enableButton = (page) => page.getByRole('button', { name: 'Bật trợ lý AI' });
const sidebar = (page) => page.getByRole('navigation', { name: 'Hội thoại' });
const basicMode = (reason) => ['mode', { mode: 'basic', reason }];
const done = (conversationId, messageId) => ['done', { conversationId, intent: null, messageId }];
const getConversations = () => [toConversation('c1', 'Hội thoại một', { question: 'Hỏi một', answer: 'Hạn nộp **05/11/2027** [1].\nCần IELTS 6.5.' })];

async function openPage(page, path, options) {
  await installMockApi(page, { authenticated: true });
  const { counts } = await installStreamChatApi(page, options);
  await page.goto(path);
  return counts;
}

for (const width of [360, 1280]) {
  test(`${width}px, trợ lý không trực tuyến, chưa đồng ý: không lỗi console, không mời bật AI, màn chào và gợi ý của chế độ cơ bản`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await page.setViewportSize({ width, height: 800 });
    await openPage(page, '/chat', { consent: NO_CONSENT, statusReply: OFFLINE });

    await expect(panel(page).getByText('Bạn muốn hỏi gì về học bổng?')).toBeVisible();
    await expect(panel(page).getByText(/^Trợ lý AI đang tắt\. Chế độ cơ bản tìm học bổng/)).toBeVisible();
    await expect(panel(page).getByRole('button', { name: 'Học bổng Nhật thạc sĩ GPA 3.2' })).toBeVisible();
    await expect(panel(page).getByText(BASIC_HINT)).toBeVisible();

    // Không mời bật, không xin gửi dữ liệu cho AI, không hứa có số nguồn, không gợi ý câu chế độ cơ bản không trả lời được
    await expect(page.getByText(/Bật trợ lý AI|Groq|số nguồn|bài luận/)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('"Hỏi AI" ở trang chi tiết khi trợ lý tắt: hỏi về đúng học bổng đó, câu trả lời có thẻ dẫn về trang chi tiết', async ({ page }) => {
  const [, scholarship] = E2E_SCHOLARSHIPS;
  const conversations = [];
  await openPage(page, `/scholarships/${scholarship.slug}`, { conversations, consent: NO_CONSENT, statusReply: OFFLINE });
  await page.getByRole('region', { name: 'Hỏi AI về học bổng' }).getByRole('link', { name: 'Hỏi AI' }).click();

  await expect(panel(page).getByText(`Hỏi về ${scholarship.title}`)).toBeVisible();
  await expect(panel(page).getByText(/giấy tờ|đủ điều kiện/)).toHaveCount(0);
  await panel(page).getByRole('button', { name: 'Hạn nộp và giá trị học bổng là bao nhiêu?' }).click();
  await waitForTurn(page, 0);
  expect(await page.evaluate(() => window.chatTurns[0].body.scholarshipId)).toBe(scholarship.id);

  const url = `/scholarships/${scholarship.slug}`;
  const card = { n: 1, title: scholarship.title, url, updatedAt: null, kind: 'scholarship', scholarshipId: scholarship.id, officialUrl: 'https://official.example/apply' };
  const answer = `Đây là thông tin của học bổng bạn đang hỏi [1]:\n\n• **${scholarship.title}** (FCDO)\n  Mức tài trợ: Toàn phần`;
  conversations.push({ ...toConversation('c9', 'Hỏi hạn nộp', { question: 'Hạn nộp?', answer, sources: [card] }), scholarship_id: scholarship.id });
  await sendEvents(page, 0, [basicMode('offline'), ['token', answer], ['sources', [card]], done('c9', 'c9-a')], 'close');

  await expect(panel(page).getByText('Trợ lý AI đang tắt — chế độ cơ bản').last()).toBeVisible();
  await expect(panel(page).getByText('Mức tài trợ: Toàn phần')).toBeVisible();
  const title = page.getByRole('list', { name: 'Tin nhắn', exact: true }).getByRole('link', { name: scholarship.title });
  await expect(title).toHaveAttribute('href', url);
  // Có chuột: trả lời xong con trỏ về ô nhập để hỏi tiếp
  await expect(textbox(page)).toBeFocused();
});

test('nút sao chép chỉ có ở câu trả lời, chép chữ đã bỏ dấu in đậm và báo "Đã sao chép" trong 2 giây', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openPage(page, '/chat?c=c1', { conversations: getConversations() });

  const copy = page.getByRole('button', { name: 'Sao chép câu trả lời' });
  await expect(copy).toHaveCount(1);
  expect((await copy.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await copy.click();

  await expect(page.getByRole('button', { name: 'Đã sao chép' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Hạn nộp 05/11/2027 [1].\nCần IELTS 6.5.');
  await expect(copy).toBeVisible();
  await expect(panel(page).getByText(AI_HINT)).toBeVisible();
  await expect(panel(page).getByText(BASIC_HINT)).toHaveCount(0);
});

test('bộ đếm ký tự: ẩn dưới 1.000, chạm 2.000 thì chặn và nói rõ phần dư không được nhận', async ({ page }) => {
  await openPage(page, '/chat', { consent: NO_CONSENT, statusReply: OFFLINE });
  const counter = panel(page).getByText(/\/2\.000$/);
  const note = panel(page).getByText('Đã đủ 2.000 ký tự, phần dư không được nhận.');

  await textbox(page).fill('a'.repeat(999));
  await expect(counter).toHaveCount(0);
  await textbox(page).fill('a'.repeat(1990));
  await expect(counter).toHaveText('1.990/2.000');
  await expect(note).toHaveCount(0);

  // Dán 50 ký tự khi chỉ còn chỗ cho 10 (insertText đi qua maxLength như người dùng gõ hoặc dán)
  await textbox(page).focus();
  await page.keyboard.insertText('b'.repeat(50));
  await expect(counter).toHaveText('2.000/2.000');
  await expect(note).toBeVisible();
  expect((await textbox(page).inputValue()).length).toBe(2000);
});

test('trợ lý bật rồi tắt sau khi đã mở trang: lượt hỏi báo khác thì trang hỏi lại trạng thái, nút mời bật hiện ra rồi mất đi', async ({ page }) => {
  const conversations = getConversations();
  const counts = await openPage(page, '/chat?c=c1', { conversations, consent: NO_CONSENT, statusReply: (index) => ({ online: index === 1 }) });
  await expect(panel(page).getByText('Trợ lý AI đang tắt — chế độ cơ bản')).toBeVisible();
  await expect(enableButton(page)).toHaveCount(0);

  // Lý do khớp trạng thái đang giữ: không hỏi lại
  await ask(page, 'Câu một', 0);
  await sendEvents(page, 0, [basicMode('offline'), ['token', 'Đáp câu một'], done('c1', 'm1')], 'close');
  await expect(panel(page).getByText('Đáp câu một')).toBeVisible();
  expect(counts.status).toBe(1);

  await ask(page, 'Câu hai', 1);
  await sendEvents(page, 1, [basicMode('noConsent'), ['token', 'Đáp câu hai'], done('c1', 'm2')], 'close');
  await expect(enableButton(page)).toBeVisible();

  await ask(page, 'Câu ba', 2);
  await sendEvents(page, 2, [basicMode('offline'), ['token', 'Đáp câu ba'], done('c1', 'm3')], 'close');
  await expect(enableButton(page)).toHaveCount(0);
  expect(counts.status).toBe(3);
});

test('tải lại trạng thái và danh sách hỏng ở nền: khung chat, chữ đang gõ, lượt đang trả lời và danh sách cũ đều còn', async ({ page }) => {
  const FAIL_AFTER_FIRST = (index) => (index > 0 ? { status: 500 } : null);
  const counts = await openPage(page, '/chat?c=c1', { conversations: getConversations(), statusReply: FAIL_AFTER_FIRST, listReply: FAIL_AFTER_FIRST });
  await expect(panel(page).getByText('Cần IELTS 6.5.')).toBeVisible();

  await ask(page, 'Câu một', 0);
  await textbox(page).fill('Câu đang gõ dở');
  await sendEvents(page, 0, [basicMode('offline'), ['token', 'Đang trả lời']]);
  // Lần đầu + ba lần của lượt tải lại (TanStack Query thử lại hai lần) đều đã xong
  await expect.poll(() => counts.status, { timeout: 15_000 }).toBe(4);
  await page.waitForTimeout(500);

  await expect(page.getByText('Không mở được trợ lý')).toHaveCount(0);
  await expect(panel(page).getByText('Đang trả lời', { exact: true })).toBeVisible();
  await expect(textbox(page)).toHaveValue('Câu đang gõ dở');
  expect(await page.evaluate(() => window.chatTurns[0].aborted)).toBe(false);

  await sendEvents(page, 0, [['token', ' xong'], done('c1', 'm1')], 'close');
  await expect.poll(() => counts.list, { timeout: 15_000 }).toBe(4);
  await page.waitForTimeout(500);
  await expect(page.getByText('Không tải được danh sách hội thoại.')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Hội thoại' }).getByRole('button', { name: /^Hội thoại một/ })).toBeVisible();
});

// Danh sách rỗng không phải thứ để giữ lại: câu hỏi đầu tiên đã tạo hội thoại mà cột trái còn ghi "Chưa có hội thoại nào" là sai
test.describe('người mới hỏi câu đầu tiên', () => {
  const EMPTY_LIST = /^Chưa có hội thoại nào/;
  const FIRST = toConversation('c1', 'Câu đầu tiên', { question: 'Câu đầu tiên', answer: 'Đáp câu đầu tiên' });
  const answerFirst = (page) => sendEvents(page, 0, [basicMode('offline'), ['token', 'Đáp câu đầu tiên'], done('c1', 'c1-a')], 'close');

  async function openAsNewUser(page, listReply) {
    const conversations = [];
    await openPage(page, '/chat', { conversations, consent: NO_CONSENT, statusReply: OFFLINE, listReply });
    await expect(sidebar(page).getByText(EMPTY_LIST)).toBeVisible();
    await ask(page, 'Câu đầu tiên', 0);
    conversations.push(FIRST);
  }

  test('danh sách tải lại hỏng: cột trái báo lỗi kèm nút thử lại, thử lại thì hiện hội thoại vừa tạo', async ({ page }) => {
    // Lần đầu rỗng, ba lần của lượt tải lại hỏng (TanStack Query thử lại hai lần), bấm "Thử lại" thì được
    await openAsNewUser(page, (index) => (index >= 1 && index <= 3 ? { status: 500 } : null));
    await answerFirst(page);

    await expect(sidebar(page).getByText('Không tải được danh sách hội thoại.')).toBeVisible({ timeout: 15_000 });
    await expect(sidebar(page).getByText(EMPTY_LIST)).toHaveCount(0);
    await sidebar(page).getByRole('button', { name: 'Thử lại' }).click();
    await expect(sidebar(page).getByRole('button', { name: /^Câu đầu tiên/ })).toBeVisible();
  });

  test('mất mạng trước khi danh sách tải lại: cột trái báo đang chờ mạng, có mạng thì tự hiện hội thoại vừa tạo', async ({ page, context }) => {
    await openAsNewUser(page);
    await context.setOffline(true);
    await answerFirst(page);

    await expect(sidebar(page).getByText('Danh sách sẽ tải lại khi có mạng.')).toBeVisible();
    await expect(sidebar(page).getByText(EMPTY_LIST)).toHaveCount(0);
    await context.setOffline(false);
    await expect(sidebar(page).getByRole('button', { name: /^Câu đầu tiên/ })).toBeVisible();
  });
});

test('trợ lý đang chạy, có chuột: dòng nhắc có phần phím', async ({ page }) => {
  await openPage(page, '/chat', { conversations: [] });
  await expect(panel(page).getByText(KEYS_HINT)).toBeVisible();
});

test.describe('màn cảm ứng', () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });

  test('dòng nhắc bỏ phần phím; trả lời xong con trỏ không tự về ô nhập, bàn phím không bật lên che câu trả lời', async ({ page }) => {
    await openPage(page, '/chat?c=c1', { conversations: getConversations() });
    await expect(panel(page).getByText(AI_HINT)).toBeVisible();
    await expect(panel(page).getByText(KEYS_HINT)).toBeHidden();

    await textbox(page).fill('Câu một');
    await page.getByRole('button', { name: 'Gửi câu hỏi' }).tap();
    await waitForTurn(page, 0);
    await sendEvents(page, 0, [['mode', 'ai'], ['token', 'Đáp câu một'], done('c1', 'm1')], 'close');
    await expect(page.getByRole('button', { name: 'Sao chép câu trả lời' })).toHaveCount(2);
    await expect(textbox(page)).not.toBeFocused();
  });
});
