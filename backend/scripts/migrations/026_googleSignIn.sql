-- ============================================================
-- SCHOLARSGO — 026: đăng nhập bằng Google
-- ============================================================
--   users.google_sub  mã định danh tài khoản Google (claim "sub" trong ID token: không đổi, không dùng lại).
--                     NULL = chưa từng đăng nhập bằng Google. Một tài khoản Google chỉ nối với một người dùng
-- Đăng nhập Google lần đầu với email đã có tài khoản thì nối vào tài khoản đó (Google đã xác minh email).
-- Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users (google_sub) WHERE google_sub IS NOT NULL;

COMMIT;
