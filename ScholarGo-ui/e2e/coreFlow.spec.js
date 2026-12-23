import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

import { E2E_USER, installMockApi } from './fixtures/mockApi.js';

const FIXTURE_CV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), './fixtures/sampleCv.pdf');

test('F13: luồng trọn vẹn đăng nhập → upload CV → xác nhận → nhận gợi ý → đặt theo dõi → nhận thông báo', async ({ page }) => {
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

  // 2. Upload CV tại trang Hồ sơ: AI đọc rồi ghi thẳng vào hồ sơ
  await page.goto('/dashboard?tab=profile');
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

  // Hộp thoại báo lại phần đã ghi, kèm lĩnh vực + kỹ năng; không còn bước xác nhận (không gọi PUT /profile)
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

  // 4. Đặt theo dõi bộ lọc (mức 1) trên trang chủ và kiểm tra tại cài đặt theo dõi + bật gợi ý mức 2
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
  await expect(page.getByText('Thạc sĩ · Nhật Bản')).toBeVisible();

  // Bật công tắc gợi ý mức 2 (F18) và kiểm tra lưu qua PUT /profile
  const matchAlertsSwitch = page.getByRole('switch', { name: 'Gợi ý học bổng mới theo hồ sơ' });
  await matchAlertsSwitch.click();
  await expect(matchAlertsSwitch).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => apiState.log.profileUpdates.length).toBe(1);
  expect(apiState.log.profileUpdates[0]).toEqual({ match_alerts: true });
  await expect(page.getByText(/Cần bật.*Cho phép AI phân tích hồ sơ/)).toBeVisible();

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

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
