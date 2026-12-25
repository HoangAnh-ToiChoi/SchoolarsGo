// Luôn cùng nguồn với trang: dev đi qua proxy của Vite, bản thật đi qua rewrite của Vercel.
// Nhờ vậy cookie đặt được SameSite=Strict và CSP chỉ cần connect-src 'self'
export const API_BASE_URL = '/api';

export const PAGE_SIZE = 20;
export const EMPTY_META = { page: 1, totalPages: 1, total: 0 };
export const SKELETON_ROWS = 8;
export const AUTH_SLOW_MS = 3000;

// Nút "Đăng nhập với Google": cùng Client ID với web sinh viên. Không đặt thì trang đăng nhập không hiện nút
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
export const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';
