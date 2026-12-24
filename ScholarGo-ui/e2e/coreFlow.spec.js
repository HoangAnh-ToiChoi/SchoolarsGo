import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

import { E2E_USER, installMockApi } from './fixtures/mockApi.js';

const FIXTURE_CV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), './fixtures/sampleCv.pdf');

test('F13: luồng trọn vẹn đăng nhập → upload CV → nhận gợi ý → đặt theo dõi → nhận thông báo → kiểm điều kiện', async ({ page }) => {
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  const apiState = await installMockApi(page, { authenticated: false });

  // 1. Đăng nhập
  await page.goto('/login');
  await page.getByLabel('Email').fill(E2E_USER.email);
  await page.getByLabel('Mật khẩu').fill('MatKhauTest#2026');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Học bổng đang mở' })).toBeVisible();
  expect(apiState.log.loginBodies).toEqual([{ email: E2E_USER.email, password: 'MatKhauTest#2026' }]);

  // Kiểm tra AppShell giữ nguyên DOM node <header> khi điều hướng SPA từ '/' sang '/dashboard' (không unmount gây khựng)
  await page.evaluate(() => {
    window.__e2eHeaderNode = document.querySelector('header');
  });
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tổng quan' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: /Chào / })).toBeVisible();
  const keptHeader = await page.evaluate(() => document.querySelector('header') === window.__e2eHeaderNode);
  expect(keptHeader, 'Header phải được giữ nguyên khi chuyển trang giữa / và /dashboard').toBe(true);

  // 2. Upload CV tại trang Hồ sơ (/profile?section=academic): AI đọc rồi ghi thẳng vào hồ sơ
  await page.goto('/profile?section=academic');
  await page.getByRole('button', { name: 'Điền nhanh từ CV' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Chọn file CV để trích xuất thông tin').setInputFiles(FIXTURE_CV);

  // Kiểm tra request gửi FormData đúng multipart/form-data (không tự đặt application/json)
  await expect(dialog.getByText('Đã cập nhật hồ sơ từ CV')).toBeVisible();
  expect(apiState.log.cvUploads.length).toBe(1);
  expect(apiState.log.cvUploads[0].contentType).toMatch(/^multipart\/form-data;\s*boundary=/i);
  expect(apiState.log.cvUploads[0].rawText).toContain('name="file"');
  expect(apiState.log.cvUploads[0].rawText).toContain('filename="sampleCv.pdf"');
  expect(apiState.log.cvUploads[0].rawText).toContain('Content-Type: application/pdf');

  // Hộp thoại báo lại phần đã ghi, kèm lĩnh vực + kỹ năng; không gọi PUT /profile
  await expect(dialog.getByText('Data Science')).toBeVisible();
  await expect(dialog.getByText('Machine Learning')).toBeVisible();
  await dialog.getByRole('button', { name: 'Xong' }).click();

  await expect(dialog).toBeHidden();
  expect(apiState.log.profileUpdates.length).toBe(0);

  // 3. Nhận gợi ý ở trang /recommend
  await page.goto('/recommend');
  await expect(page.getByRole('heading', { name: 'Gợi ý cho bạn' })).toBeVisible();
  await expect(page.getByText('MEXT Research Student Scholarship')).toBeVisible();
  await expect(page.getByText('91%')).toBeVisible();
  await expect(page.getByText('GPA vượt yêu cầu tối thiểu 3.0/4.0')).toBeVisible();

  // 4. Đặt theo dõi bộ lọc (mức 1) trên trang chủ và kiểm tra redirect đường dẫn cũ /dashboard?tab=profile#scholarshipAlerts
  await page.goto('/');
  await page.getByRole('button', { name: /Bộ lọc/ }).click();
  const filterPanel = page.getByRole('region', { name: 'Bộ lọc học bổng' });
  await expect(filterPanel).toBeVisible();

  await filterPanel.getByLabel('Quốc gia').selectOption('Japan');
  await filterPanel.getByLabel('Bậc học').selectOption('Master');
  await filterPanel.getByRole('button', { name: 'Báo tôi khi có học bổng mới như thế này' }).click();

  await expect.poll(() => apiState.log.alertCreates.length).toBe(1);
  expect(apiState.log.alertCreates[0]).toEqual({ filters: { country: 'Japan', degree: 'Master' } });

  await page.goto('/dashboard?tab=profile#scholarshipAlerts');
  await expect(page).toHaveURL(/\/profile\?section=alerts#scholarshipAlerts$/);
  await expect(page.getByText('Thạc sĩ · Nhật Bản')).toBeVisible();

  // Mức 2 (hợp hồ sơ): khóa tới khi cho phép AI (PUT /profile), sau đó chọn kênh (PUT /notifications/preferences)
  const profileChannel = page.getByLabel('Học bổng mới hợp hồ sơ');
  await expect(profileChannel).toHaveValue('off');
  await expect(profileChannel).toBeDisabled();

  const aiConsentSwitch = page.getByRole('switch', { name: 'Cho phép AI phân tích hồ sơ' });
  await aiConsentSwitch.click();
  await expect(aiConsentSwitch).toHaveAttribute('aria-checked', 'true');
  expect(apiState.log.profileUpdates).toEqual([{ ai_consent: true }]);

  await profileChannel.selectOption('Mail + chuông');
  await expect.poll(() => apiState.log.preferenceUpdates).toEqual([{ profile: 'instant' }]);
  await expect(profileChannel).toHaveValue('instant');

  // 5. Mở chuông nhận thông báo (mức 1 vừa sinh + mức 2 có lý do), bấm mở chi tiết và đánh dấu đã đọc
  const bellButton = page.getByRole('button', { name: /Thông báo/ });
  await expect(bellButton).toHaveAttribute('aria-label', /2 chưa đọc/);
  await bellButton.click();

  await expect(page.getByText('Học bổng mới hợp với hồ sơ của bạn')).toBeVisible();
  await expect(page.getByText('GPA đạt yêu cầu tối thiểu 2.8/4.0')).toBeVisible();

  const level1Item = page.getByRole('menuitem', { name: /MEXT Research Student Scholarship/ });
  await expect(level1Item).toBeVisible();
  await level1Item.click();

  await expect(page).toHaveURL(/\/scholarships\/mext-research-student$/);
  await expect(page.getByRole('heading', { name: 'MEXT Research Student Scholarship' })).toBeVisible();
  await expect.poll(() => apiState.log.readNotificationIds.length).toBe(1);
  await expect(page.getByRole('button', { name: /Thông báo/ })).toHaveAttribute('aria-label', /1 chưa đọc/);

  // 6. Bấm tab "Bạn có đủ điều kiện?" ngay cạnh Tổng quan và kiểm tra số tiêu chí đạt chính xác (5/5)
  const fitTab = page.getByRole('tab', { name: /Bạn có đủ điều kiện\?/ });
  await expect(fitTab).toBeVisible();
  await fitTab.click();
  await expect(page.getByText('Bạn đạt 5/5 điều kiện')).toBeVisible();

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('Auth loading: hiện vòng xoay và cảnh báo SlowLoading khi đăng nhập phản hồi chậm', async ({ page }) => {
  await installMockApi(page, { authenticated: false, loginDelayMs: 4500 });

  await page.goto('/login');
  await page.getByLabel('Email').fill(E2E_USER.email);
  await page.getByLabel('Mật khẩu').fill('MatKhauTest#2026');

  const submitBtn = page.getByRole('button', { name: 'Đăng nhập' });
  await submitBtn.click();

  await expect(page.getByRole('button', { name: 'Đang đăng nhập…' })).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByText(/Máy chủ đang khởi động hoặc phản hồi chậm/)).toBeVisible({ timeout: 5000 });
  await expect(page).toHaveURL(/\/$/, { timeout: 6000 });
});
