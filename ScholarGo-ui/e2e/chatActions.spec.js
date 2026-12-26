import { expect, test } from '@playwright/test';

import { E2E_SCHOLARSHIPS, installMockApi } from './fixtures/mockApi.js';
import { installMockChatApi } from './fixtures/mockChatApi.js';

const LONG_TITLE = 'Học bổng toàn phần dành cho nghiên cứu sinh quốc tế tại Đại học Công nghệ và Khoa học Ứng dụng '.repeat(2);
const [, inApp] = E2E_SCHOLARSHIPS;
const OUTSIDE_URL = 'https://uni.example/award';
const SOURCES = [
  { n: 1, title: inApp.title, url: `/scholarships/${inApp.slug}`, updatedAt: '2026-12-20', kind: 'scholarship', scholarshipId: inApp.id, officialUrl: 'https://official.example/apply', deadlineState: 'open', checkedAt: '2026-12-23',
    deadlines: [
      { date: '2027-01-15', kind: 'admission', appliesTo: 'Thạc sĩ quốc tế, mọi chương trình dạy bằng tiếng Anh', note: '' },
      { date: '2027-02-01', kind: 'scholarship', appliesTo: '', note: '' },
    ] },
  { n: 2, title: LONG_TITLE, url: OUTSIDE_URL, updatedAt: null, kind: 'scholarship', scholarshipId: 'outside-1' },
  { n: 3, title: 'Cẩm nang › Bài luận', url: 'https://example.org/handbook', updatedAt: null, kind: 'handbook', scholarshipId: null },
];
const ANSWER = `Bạn còn kịp nộp **${inApp.title}** [1]. ${'Hồ sơ gồm CV, bài luận, thư giới thiệu và bảng điểm.\n'.repeat(12)}Ngoài ra có một học bổng khác [2]. Xem https://official.example/apply, đừng vào https://other.example/x.`;

for (const width of [360, 768, 1024, 1280]) {
  test(`chat ${width}px: lưu học bổng, mở trang chính thức, bấm [n] tới nguồn, không trôi ngang`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.setViewportSize({ width, height: 800 });
    // Thẻ nguồn so hạn nộp với hôm nay: cố định ngày để test không hỏng khi hạn trong dữ liệu giả đã qua
    await page.clock.setFixedTime(new Date('2026-12-23T03:00:00Z'));
    await installMockApi(page, { authenticated: true });
    await installMockChatApi(page, { answer: ANSWER, sources: SOURCES });

    await page.goto('/chat');
    await page.getByRole('textbox').last().fill('Học bổng nào còn mở?');
    await page.keyboard.press('Enter');

    // Câu trả lời dài kèm thẻ nguồn: khung dừng ở câu hỏi, không cuộn mất phần đầu câu trả lời
    await expect(page.locator('[data-role="user"]')).toBeInViewport();

    // Học bổng có trong ScholarsGo: lưu được, bấm lại thì bỏ lưu
    const first = page.getByRole('group', { name: `Việc tiếp theo với ${inApp.title}` });
    await first.getByRole('button', { name: 'Lưu học bổng' }).click();
    await expect(first.getByRole('button', { name: 'Đã lưu' })).toBeVisible();
    await expect(first.getByRole('link', { name: /Trang chính thức/ })).toHaveAttribute('href', 'https://official.example/apply');

    // Link trong câu trả lời: chỉ link của trang nguồn bấm được
    await expect(page.getByRole('link', { name: /^official\.example/ })).toHaveAttribute('href', 'https://official.example/apply');
    await expect(page.getByText('https://other.example/x')).toBeVisible();
    await expect(page.getByRole('link', { name: /other\.example/ })).toHaveCount(0);

    // Đủ mốc hạn nộp trên thẻ nguồn để đối chiếu với câu trả lời
    const deadlines = page.getByRole('list', { name: 'Các mốc hạn nộp' });
    await expect(deadlines.getByRole('listitem')).toHaveText([/^15\/01\/2027 \(hạn nộp đơn vào trường, Thạc sĩ/, '01/02/2027 (hạn học bổng)']);

    // Học bổng chưa có trong ScholarsGo: không hiện nút lưu vì bấm sẽ báo lỗi
    const second = page.getByRole('group', { name: /Việc tiếp theo với Học bổng toàn phần/ });
    await expect(second.getByRole('button')).toHaveCount(0);
    await expect(second.getByRole('link', { name: /Trang chính thức/ })).toHaveAttribute('href', OUTSIDE_URL);

    // Nguồn không được trích thì gập lại
    await expect(page.getByText('Cẩm nang › Bài luận')).toBeHidden();
    await page.getByText('Nguồn khác đã đọc (1)').click();
    await expect(page.getByText('Cẩm nang › Bài luận')).toBeVisible();

    await page.getByRole('button', { name: 'Xem nguồn 2' }).click();
    await expect(page.getByRole('listitem').filter({ has: second }).last()).toBeFocused();
    await expect(second).toBeInViewport();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const control of await page.getByRole('group', { name: /Việc tiếp theo/ }).locator('a, button').all()) {
      expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(40);
    }
    // Tên học bổng trên thẻ nguồn là link tới trang chi tiết hoặc trang ngoài (tên dài bị cắt): vùng bấm cũng phải đủ 44px
    for (const name of [inApp.title, /^Học bổng toàn phần dành cho nghiên cứu sinh/]) {
      expect((await page.getByRole('link', { name }).boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    expect(errors).toEqual([]);
  });
}
