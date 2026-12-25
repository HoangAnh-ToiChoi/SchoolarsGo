import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_DEV_PORT = 5174;
const DEFAULT_PREVIEW_PORT = 4174;
const DEFAULT_API_PROXY_TARGET = 'http://localhost:3001';

// Chống XSS: chặt hơn web sinh viên vì trang này không cần Supabase hay ảnh ngoài; chỉ mở đúng phần Google cho nút đăng nhập. Chỉ gắn khi build
// (bản dev của Vite cần script nội tuyến). frame-ancestors không dùng được trong thẻ meta nên nằm ở vercel.json
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self' https://accounts.google.com/gsi/",
  "frame-src https://accounts.google.com/gsi/",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

function cspPlugin() {
  const tag = `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`;
  return { name: 'scholarsgo-admin-csp', apply: 'build', transformIndexHtml: (html) => html.replace('<head>', tag) };
}

// Biểu đồ (recharts) chỉ trang Tổng quan dùng: để Rollup tự tách theo trang, không gộp vào file tải lần đầu
function vendorChunk(id) {
  if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(id)) return 'react';
  if (/node_modules\/(@tanstack|axios)\//.test(id)) return 'data';
  return undefined;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxy = { '/api': { target: env.API_PROXY_TARGET || DEFAULT_API_PROXY_TARGET } };

  return {
    plugins: [react(), cspPlugin()],
    resolve: { alias: { '~': path.resolve(ROOT_DIR, './src') } },
    build: { rollupOptions: { output: { manualChunks: vendorChunk } } },
    // strictPort: cổng khác thì server admin từ chối vì sai origin, báo lỗi ngay dễ hiểu hơn
    server: { port: Number(env.DEV_SERVER_PORT) || DEFAULT_DEV_PORT, strictPort: true, proxy },
    preview: { port: DEFAULT_PREVIEW_PORT, proxy },
  };
});
