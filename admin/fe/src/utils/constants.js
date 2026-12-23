// Luôn cùng nguồn với trang: dev đi qua proxy của Vite, bản thật đi qua rewrite của Vercel.
// Nhờ vậy cookie đặt được SameSite=Strict và CSP chỉ cần connect-src 'self'
export const API_BASE_URL = '/api';

export const PAGE_SIZE = 20;
export const EMPTY_META = { page: 1, totalPages: 1, total: 0 };
export const SKELETON_ROWS = 8;
