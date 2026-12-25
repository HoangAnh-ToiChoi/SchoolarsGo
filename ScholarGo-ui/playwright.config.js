import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);
const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
// Mặc định 1 worker ở máy local để tránh chạy nhiều trình duyệt song song gây quá tải CPU; CI chạy 2 worker
const localWorkers = Number(process.env.PLAYWRIGHT_WORKERS) || 1;

// Chạy trên bản build production (vite preview) để kiểm luôn CSP header và cấu hình route thật.
// CI dùng Chromium mặc định; máy local có thể đặt PLAYWRIGHT_CHANNEL=msedge hoặc chrome nếu không tải Chromium riêng.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : localWorkers,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !isCI,
    timeout: 180_000,
    env: {
      ...process.env,
      VITE_API_BASE_URL: '/api',
      VITE_DEMO_MODE: 'false',
    },
  },
});
