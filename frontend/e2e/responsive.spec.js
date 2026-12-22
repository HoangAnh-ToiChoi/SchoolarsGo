import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

import { installMockApi } from './fixtures/mockApi.js';

const FIXTURE_CV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), './fixtures/sampleCv.pdf');

// 5 kích thước màn hình chuẩn của UI 2.0 (Đợt 6)
const VIEWPORTS = [
  { name: '360px', width: 360, height: 800 },
  { name: '390px', width: 390, height: 844 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1280px', width: 1280, height: 800 },
];

const ADMIN_VIEWPORTS = VIEWPORTS.filter((vp) => vp.width >= 1024);

// Nhóm 1: 5 trang Auth + trang 404 (chế độ khách)
const AUTH_AND_NOT_FOUND_PAGES = [
  { name: 'login', path: '/login', waitForHeading: /Chào mừng quay lại/, hasAuthArtwork: true },
  { name: 'register', path: '/register', waitForHeading: /Tạo tài khoản/, hasAuthArtwork: true },
  { name: 'forgotPassword', path: '/forgotPassword', waitForHeading: /Quên mật khẩu/, hasAuthArtwork: true },
  { name: 'resetPassword', path: '/resetPassword?token=e2e-token', waitForHeading: /Đặt mật khẩu mới/, hasAuthArtwork: true },
  { name: 'verifyEmail', path: '/verifyEmail?token=e2e-token', waitForHeading: /Xác minh email/, hasAuthArtwork: true },
  { name: 'notFound', path: '/khong-ton-tai', waitForHeading: /Trang này đã/, hasAuthArtwork: false },
];

// Nhóm 2: 11 trang Explore + Workspace (đã đăng nhập)
const APP_PAGES = [
  { name: 'home', path: '/', waitForHeading: /Học bổng đang mở/ },
  { name: 'scholarshipDetail', path: '/scholarships/mext-research-student', waitForHeading: /MEXT Research Student Scholarship/ },
  {
    name: 'compare',
    path: '/compare?ids=10000000-0000-4000-8000-000000000001,10000000-0000-4000-8000-000000000002',
    waitForHeading: /So sánh học bổng/,
  },
  { name: 'news', path: '/news', waitForHeading: /Tin tức du học/ },
  { name: 'recommend', path: '/recommend', waitForHeading: /Gợi ý cho bạn/ },
  { name: 'dashboard', path: '/dashboard', waitForHeading: /Chào / },
  { name: 'saved', path: '/saved', waitForHeading: /Học bổng đã lưu/ },
  { name: 'applications', path: '/applications', waitForHeading: /Đơn ứng tuyển/ },
  {
    name: 'applicationDetail',
    path: '/applications/40000000-0000-4000-8000-000000000001',
    waitForHeading: /MEXT Research Student Scholarship/,
  },
  { name: 'deadlines', path: '/deadlines', waitForHeading: /Lịch (deadline|hạn nộp)/ },
  { name: 'profile', path: '/profile', waitForHeading: /Thông tin cá nhân|Hồ sơ|Nguyễn Minh Anh|Tài khoản/ },
  { name: 'chat', path: '/chat', waitForHeading: /Hỏi AI|ScholarsBot/ },
];

// Nhóm 3: 3 trang Quản trị (desktop 1024px & 1280px)
const ADMIN_PAGES = [
  { name: 'adminDashboard', path: '/admin', waitForHeading: /Tổng quan hệ thống/ },
  { name: 'adminUsers', path: '/admin/users', waitForHeading: /Quản lý người dùng/ },
  { name: 'adminScholarships', path: '/admin/scholarships', waitForHeading: /Quản lý học bổng/ },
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

    // Kiểm tra nút / liên kết / ô nhập hiển thị có bị vượt mép khung nhìn không
    for (const ctrl of document.querySelectorAll('main button, main a, main input, main select, header button, header a, nav a')) {
      const style = window.getComputedStyle(ctrl);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (ctrl.className && String(ctrl.className).includes('sr-only')) continue;
      const rect = ctrl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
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

function attachErrorCollectors(page) {
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  return { consoleErrors, pageErrors };
}

for (const vp of VIEWPORTS) {
  test(`UI 2.0 Auth & 404 (${vp.name}): không tràn ngang, ảnh dùng chung và 0 lỗi trên 6 trang`, async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await installMockApi(page, { authenticated: false });

    for (const target of AUTH_AND_NOT_FOUND_PAGES) {
      await page.goto(target.path);
      await expect(page.getByRole('heading', { name: target.waitForHeading }).first()).toBeVisible();
      await waitForLayoutStable(page);
      await assertNoHorizontalOverflow(page, `${vp.name}:${target.name}`);

      if (target.hasAuthArtwork) {
        const aside = page.locator('aside').first();
        if (vp.width >= 1024) {
          await expect(aside).toBeVisible();
          const artwork = aside.locator('img').first();
          await expect(artwork).toBeVisible();
          const loaded = await artwork.evaluate((img) => img.complete && img.naturalWidth > 0);
          expect(loaded, `[${vp.name}:${target.name}] ảnh minh họa AuthLayout phải tải thành công`).toBe(true);
        } else {
          await expect(aside).toBeHidden();
        }
      }
    }

    expect(pageErrors, `[${vp.name}:Auth] pageerror`).toEqual([]);
    expect(consoleErrors, `[${vp.name}:Auth] console.error`).toEqual([]);
  });

  test(`UI 2.0 Explore & Workspace (${vp.name}): không tràn ngang và 0 lỗi trên 12 trang`, async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await installMockApi(page, { authenticated: true, withAlerts: true });

    for (const target of APP_PAGES) {
      await page.goto(target.path);
      await expect(page.getByRole('heading', { name: target.waitForHeading }).first()).toBeVisible();
      await waitForLayoutStable(page);
      await assertNoHorizontalOverflow(page, `${vp.name}:${target.name}`);

      if (target.name === 'home') {
        // Kiểm tra App Shell UI 2.0: MobileTabBar (< 768px) vs thanh 8 tab ngang (≥ 768px)
        const mobileNav = page.getByRole('navigation', { name: 'Điều hướng di động' });
        const desktopNav = page.getByRole('navigation', { name: 'Điều hướng chính' });
        if (vp.width < 768) {
          await expect(mobileNav).toBeVisible();
          await expect(mobileNav.getByRole('link')).toHaveCount(5);
          await expect(desktopNav).toBeHidden();
        } else {
          await expect(desktopNav).toBeVisible();
          await expect(desktopNav.getByRole('link')).toHaveCount(8);
          await expect(mobileNav).toBeHidden();
        }

        // Mở bộ lọc và kiểm tra không tràn ngang
        await page.getByRole('button', { name: /Bộ lọc/ }).click();
        await expect(page.getByRole('region', { name: 'Bộ lọc học bổng' })).toBeVisible();
        await assertNoHorizontalOverflow(page, `${vp.name}:home+FilterPanel`);

        // Mở chuông thông báo và kiểm tra không tràn khung nhìn
        await page.getByRole('button', { name: /Thông báo/ }).click();
        await expect(page.getByText('Học bổng mới hợp với hồ sơ của bạn')).toBeVisible();
        const menuBounds = await page.evaluate(() => {
          const menu = document.querySelector('[role="menu"]');
          if (!menu) return null;
          const r = menu.getBoundingClientRect();
          return { left: Math.round(r.left), right: Math.round(r.right), innerWidth: window.innerWidth };
        });
        if (menuBounds) {
          expect(menuBounds.right, `[${vp.name}:NotificationMenu] tràn phải`).toBeLessThanOrEqual(menuBounds.innerWidth + 1);
          expect(menuBounds.left, `[${vp.name}:NotificationMenu] tràn trái`).toBeGreaterThanOrEqual(-1);
        }
        await page.keyboard.press('Escape');
      }

      if (target.name === 'scholarshipDetail') {
        const fitTab = page.getByRole('tab', { name: /Bạn có đủ điều kiện\?/ });
        await expect(fitTab).toBeVisible();
        await fitTab.click();
        await expect(page.getByText('Bạn đạt 5/5 điều kiện')).toBeVisible();
        await expect(page.getByText('Học bổng tương tự')).toBeVisible();
        await waitForLayoutStable(page);
        await assertNoHorizontalOverflow(page, `${vp.name}:scholarshipDetail+eligibilityTab`);
      }

      if (target.name === 'saved') {
        // Bật So sánh để kiểm tra ComparisonBar không tràn ngang và không đè lên MobileTabBar trên mobile (< 768px)
        const compareBtn = page.getByRole('button', { name: /So sánh MEXT Research Student Scholarship/ });
        await compareBtn.click();
        const bar = page.getByRole('complementary', { name: 'Khay so sánh học bổng' });
        await expect(bar).toBeVisible();
        await waitForLayoutStable(page);
        await assertNoHorizontalOverflow(page, `${vp.name}:saved+ComparisonBar`);

        if (vp.width < 768) {
          const rects = await page.evaluate(() => {
            const comp = document.querySelector('aside[aria-label="Khay so sánh học bổng"]');
            const tabbar = document.querySelector('nav[aria-label="Điều hướng di động"]');
            if (!comp || !tabbar) return null;
            return {
              barBottom: Math.round(comp.getBoundingClientRect().bottom),
              tabTop: Math.round(tabbar.getBoundingClientRect().top),
            };
          });
          expect(rects).not.toBeNull();
          expect(
            rects.barBottom,
            `[${vp.name}:ComparisonBar] không được đè lên MobileTabBar (${JSON.stringify(rects)})`,
          ).toBeLessThanOrEqual(rects.tabTop + 1);
        }

        await bar.getByRole('button', { name: 'Xóa tất cả' }).click();
        await expect(bar).toBeHidden();
      }

      if (target.name === 'profile') {
        // Kiểm tra thêm các mục con: alerts, documents, account, và academic + CvAutofillDialog
        for (const section of ['alerts', 'documents', 'account']) {
          await page.goto(`/profile?section=${section}`);
          await waitForLayoutStable(page);
          await assertNoHorizontalOverflow(page, `${vp.name}:profile+${section}`);
        }

        await page.goto('/profile?section=academic');
        await page.getByRole('button', { name: 'Điền nhanh từ CV' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await dialog.getByLabel('Chọn file CV để trích xuất thông tin').setInputFiles(FIXTURE_CV);
        await expect(dialog.getByText('Đã cập nhật hồ sơ từ CV')).toBeVisible();

        const dialogOverflow = await page.evaluate(() => {
          const d = document.querySelector('dialog[open]');
          if (!d) return null;
          const r = d.getBoundingClientRect();
          return {
            right: Math.round(r.right),
            scrollWidth: d.scrollWidth,
            clientWidth: d.clientWidth,
            innerWidth: window.innerWidth,
          };
        });
        if (dialogOverflow) {
          expect(dialogOverflow.right, `[${vp.name}:CvAutofillDialog] tràn màn hình`).toBeLessThanOrEqual(dialogOverflow.innerWidth + 1);
          expect(dialogOverflow.scrollWidth, `[${vp.name}:CvAutofillDialog] cuộn ngang trong dialog`).toBeLessThanOrEqual(dialogOverflow.clientWidth + 1);
        }
        await page.keyboard.press('Escape');
      }
    }

    expect(pageErrors, `[${vp.name}:App] pageerror`).toEqual([]);
    expect(consoleErrors, `[${vp.name}:App] console.error`).toEqual([]);
  });
}

for (const vp of ADMIN_VIEWPORTS) {
  test(`UI 2.0 Admin Desktop (${vp.name}): sidebar tối, KPI thật và 0 lỗi trên 3 trang quản trị`, async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await installMockApi(page, { authenticated: true, role: 'admin' });

    for (const target of ADMIN_PAGES) {
      await page.goto(target.path);
      await expect(page.getByRole('heading', { name: target.waitForHeading }).first()).toBeVisible();
      await expect(page.getByRole('complementary', { name: 'Điều hướng quản trị' })).toBeVisible();
      if (target.name === 'adminDashboard') {
        await expect(page.getByText('Đơn được nhận')).toBeVisible();
      }
      await waitForLayoutStable(page);
      await assertNoHorizontalOverflow(page, `${vp.name}:${target.name}`);
    }

    expect(pageErrors, `[${vp.name}:Admin] pageerror`).toEqual([]);
    expect(consoleErrors, `[${vp.name}:Admin] console.error`).toEqual([]);
  });
}

for (const vp of [
  { name: '390px', width: 390, height: 844 },
  { name: '1280px', width: 1280, height: 800 },
]) {
  test(`Landing Smoke (${vp.name}): tải ảnh studentSide dùng chung, 0 tràn ngang và 0 lỗi`, async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await installMockApi(page, { authenticated: false });

    await page.goto('/');
    await waitForLayoutStable(page);
    const img = page.locator('img').first();
    await expect(img).toBeVisible();
    const loaded = await img.evaluate((el) => el.complete && el.naturalWidth > 0);
    expect(loaded, `[${vp.name}:Landing] ảnh studentSide dùng chung phải tải thành công`).toBe(true);

    const overflow = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
    }));
    expect(overflow.docScrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    expect(pageErrors, `[${vp.name}:Landing] pageerror`).toEqual([]);
    expect(consoleErrors, `[${vp.name}:Landing] console.error`).toEqual([]);
  });
}
