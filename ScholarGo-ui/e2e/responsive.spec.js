import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

import { installMockApi } from './fixtures/mockApi.js';

const FIXTURE_CV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), './fixtures/sampleCv.pdf');

// 4 kích thước chuẩn của F19
const VIEWPORTS = [
  { name: '360px', width: 360, height: 800 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1280px', width: 1280, height: 800 },
];

// Danh sách khóa cứng 8 trang đã làm lại theo Design System v2 (không động 11 trang legacy)
const REDESIGNED_PAGES = [
  { name: 'home', path: '/', waitForHeading: /Học bổng đang mở/ },
  { name: 'scholarshipDetail', path: '/scholarships/mext-research-student', waitForHeading: /MEXT Research Student Scholarship/ },
  { name: 'saved', path: '/saved', waitForHeading: /Học bổng đã lưu/ },
  { name: 'applications', path: '/applications', waitForHeading: /Đơn ứng tuyển/ },
  {
    name: 'applicationDetail',
    path: '/applications/40000000-0000-4000-8000-000000000001',
    waitForHeading: /MEXT Research Student Scholarship/,
  },
  { name: 'deadlines', path: '/deadlines', waitForHeading: /Lịch (deadline|hạn nộp)/ },
  { name: 'recommend', path: '/recommend', waitForHeading: /Gợi ý cho bạn/ },
  { name: 'dashboard', path: '/dashboard', waitForHeading: /Chào / },
  { name: 'profile', path: '/profile', waitForHeading: /Thông tin cá nhân|Hồ sơ|Nguyễn Minh Anh|Tài khoản/ },
  { name: 'chat', path: '/chat', waitForHeading: /Hỏi AI|ScholarsBot/ },
];

async function collectOverflowReport(page) {
  return page.evaluate(() => {
    const innerWidth = window.innerWidth;
    const docScrollWidth = document.documentElement.scrollWidth;
    const bodyScrollWidth = document.body.scrollWidth;
    const offenders = [];
    const clipped = [];

    if (docScrollWidth > innerWidth || bodyScrollWidth > innerWidth) {
      for (const el of document.querySelectorAll('body *')) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.right > innerWidth + 1) {
          offenders.push({
            tag: el.tagName.toLowerCase(),
            cls: typeof el.className === 'string' ? el.className.slice(0, 100) : '',
            text: (el.textContent || '').trim().slice(0, 50),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
          });
          if (offenders.length >= 10) break;
        }
      }
    }

    // Kiểm tra thêm nút / liên kết / ô nhập hiển thị có bị vượt mép phải khung nhìn không
    for (const ctrl of document.querySelectorAll('main button, main a, main input, main select, header button, header a')) {
      const style = window.getComputedStyle(ctrl);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (ctrl.className && String(ctrl.className).includes('sr-only')) continue;
      const rect = ctrl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Bỏ qua phần tử nằm trong vùng có chủ đích cuộn ngang (overflow-x: auto/scroll)
      let inScrollable = false;
      let parent = ctrl.parentElement;
      while (parent && parent !== document.body) {
        const ox = window.getComputedStyle(parent).overflowX;
        if (ox === 'auto' || ox === 'scroll') {
          inScrollable = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (inScrollable) continue;
      if (rect.right > innerWidth + 2 || rect.left < -2) {
        clipped.push({
          tag: ctrl.tagName.toLowerCase(),
          text: (ctrl.textContent || ctrl.getAttribute('aria-label') || '').trim().slice(0, 50),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          innerWidth,
        });
        if (clipped.length >= 10) break;
      }
    }

    return { innerWidth, docScrollWidth, bodyScrollWidth, offenders, clipped };
  });
}

async function waitForLayoutStable(page) {
  await page.evaluate(async function waitForFontsAndPaint() {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function assertNoHorizontalOverflow(page, label) {
  const report = await collectOverflowReport(page);
  expect(
    report.docScrollWidth,
    `[${label}] tràn ngang: docScrollWidth=${report.docScrollWidth} > innerWidth=${report.innerWidth}; offenders=${JSON.stringify(report.offenders)}`,
  ).toBeLessThanOrEqual(report.innerWidth);
  expect(
    report.bodyScrollWidth,
    `[${label}] body tràn ngang: bodyScrollWidth=${report.bodyScrollWidth} > innerWidth=${report.innerWidth}; offenders=${JSON.stringify(report.offenders)}`,
  ).toBeLessThanOrEqual(report.innerWidth);
  expect(
    report.clipped,
    `[${label}] nút/điều khiển vượt mép màn hình: ${JSON.stringify(report.clipped)}`,
  ).toEqual([]);
}

for (const vp of VIEWPORTS) {
  test(`F19 responsive ${vp.name}: không tràn ngang và 0 lỗi trên 8 trang đã làm lại`, async ({ page }) => {
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await installMockApi(page, { authenticated: true, withAlerts: true });

    for (const target of REDESIGNED_PAGES) {
      await page.goto(target.path);
      await expect(page.getByRole('heading', { name: target.waitForHeading }).first()).toBeVisible();
      // Đợi font và 2 khung hình vẽ xong trước khi đo kích thước tràn ngang
      await waitForLayoutStable(page);
      await assertNoHorizontalOverflow(page, `${vp.name}:${target.name}`);

      if (target.name === 'home') {
        // Kiểm tra ngăn menu di động (Sheet) trên màn hình nhỏ (< lg)
        const mobileMenuBtn = page.getByRole('button', { name: 'Mở menu' });
        if (await mobileMenuBtn.isVisible()) {
          await mobileMenuBtn.click();
          await expect(page.getByRole('navigation').first()).toBeVisible();
          await assertNoHorizontalOverflow(page, `${vp.name}:mobileDrawer`);
          await page.keyboard.press('Escape');
        }

        // Mở bộ lọc và kiểm tra không tràn ngang
        await page.getByRole('button', { name: /Bộ lọc/ }).click();
        await expect(page.getByRole('region', { name: 'Bộ lọc học bổng' })).toBeVisible();
        await assertNoHorizontalOverflow(page, `${vp.name}:home+FilterPanel`);

        // Mở chuông thông báo và kiểm tra không tràn ngang
        const bell = page.getByRole('button', { name: /Thông báo/ });
        await bell.click();
        await expect(page.getByText('Học bổng mới hợp với hồ sơ của bạn')).toBeVisible();
        const menuOverflow = await page.evaluate(() => {
          const menu = document.querySelector('[role="menu"]');
          if (!menu) return null;
          const r = menu.getBoundingClientRect();
          return { left: Math.round(r.left), right: Math.round(r.right), innerWidth: window.innerWidth };
        });
        if (menuOverflow) {
          expect(
            menuOverflow.right,
            `[${vp.name}:NotificationMenu] bị tràn phải: ${JSON.stringify(menuOverflow)}`,
          ).toBeLessThanOrEqual(menuOverflow.innerWidth + 1);
          expect(
            menuOverflow.left,
            `[${vp.name}:NotificationMenu] bị tràn trái: ${JSON.stringify(menuOverflow)}`,
          ).toBeGreaterThanOrEqual(-1);
        }
        await page.keyboard.press('Escape');
      }

      if (target.name === 'scholarshipDetail') {
        await expect(page.getByText('Bạn có đủ điều kiện?')).toBeVisible();
        await expect(page.getByText('Học bổng tương tự')).toBeVisible();
        await assertNoHorizontalOverflow(page, `${vp.name}:scholarshipDetail+blocks`);
      }

      if (target.name === 'profile') {
        // Kiểm tra mục Nhắc học bổng mới tại /profile?section=alerts
        await page.goto('/profile?section=alerts');
        await expect(
          page.getByText('Thạc sĩ · Từ khóa: Artificial Intelligence · Nhật Bản · Toàn phần (Full)'),
        ).toBeVisible();
        await waitForLayoutStable(page);
        await assertNoHorizontalOverflow(page, `${vp.name}:profile+alerts`);

        // Mở mục Hồ sơ học tập và kiểm tra dialog Điền nhanh từ CV ở cả trạng thái chọn file và màn đã lưu
        await page.goto('/profile?section=academic');
        await page.getByRole('button', { name: 'Điền nhanh từ CV' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await dialog.getByLabel('Chọn file CV để trích xuất thông tin').setInputFiles(FIXTURE_CV);
        // AI ghi thẳng vào hồ sơ rồi báo đã lưu (không còn bảng nháp xác nhận từng ô)
        await expect(dialog.getByText('Đã cập nhật hồ sơ từ CV')).toBeVisible();

        const dialogOverflow = await page.evaluate(() => {
          const d = document.querySelector('dialog[open]');
          if (!d) return null;
          const r = d.getBoundingClientRect();
          return {
            left: Math.round(r.left),
            right: Math.round(r.right),
            scrollWidth: d.scrollWidth,
            clientWidth: d.clientWidth,
            innerWidth: window.innerWidth,
          };
        });
        if (dialogOverflow) {
          expect(
            dialogOverflow.right,
            `[${vp.name}:CvAutofillDialog] tràn màn hình: ${JSON.stringify(dialogOverflow)}`,
          ).toBeLessThanOrEqual(dialogOverflow.innerWidth + 1);
          expect(
            dialogOverflow.scrollWidth,
            `[${vp.name}:CvAutofillDialog] cuộn ngang bên trong dialog: ${JSON.stringify(dialogOverflow)}`,
          ).toBeLessThanOrEqual(dialogOverflow.clientWidth + 1);
        }
        await page.keyboard.press('Escape');
      }
    }

    expect(pageErrors, `[${vp.name}] pageerror`).toEqual([]);
    expect(consoleErrors, `[${vp.name}] console.error`).toEqual([]);
  });
}
